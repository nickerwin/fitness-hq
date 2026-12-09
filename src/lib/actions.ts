import { db } from '../db'
import type { ProgramDay, Program, Settings, WorkoutSession } from '../types'
import { buildSession, dayFor, programWeek } from './training'
import { ymd } from './dates'

export async function doneHistory() {
  return (await db.sessions.where('status').equals('done').sortBy('startedAt')).reverse()
}

const locationOf = (s: { location?: WorkoutSession['location'] }) => s.location ?? 'home'
const untouched = (s: WorkoutSession) => s.status === 'active' && !s.exercises.some((e) => e.sets.some((x) => x.done)) && !s.cardio?.done && !s.warmupDone?.length

/**
 * Resume today's session for this day if one exists, otherwise create it. Returns the session id.
 * If Lake House mode was switched since an untouched session was created, it is rebuilt for the new equipment.
 */
export async function startWorkout(program: Program, day: ProgramDay, date: string, settings: Settings): Promise<number> {
  const existing = await db.sessions.where('date').equals(date).filter((s) => s.dayKey === day.key).first()
  const want = settings.lakeHouse ? 'lake' : 'home'
  if (existing?.id != null && (locationOf(existing) === want || !untouched(existing))) return existing.id
  const history = await doneHistory()
  const week = programWeek(settings.programStart, date)
  const coach = new Map((await db.coach.toArray()).map((c) => [c.key, c]))
  const s = buildSession(program, day, date, week, history, settings, coach)
  if (existing?.id != null) {
    // Keep the id and uid so links and sync still point at the same workout.
    const { location, ...rest } = existing
    void location
    await db.sessions.put({ ...rest, ...s, id: existing.id, uid: existing.uid, startedAt: existing.startedAt })
    return existing.id
  }
  return db.sessions.add(s)
}

/** Day key for activities logged outside the program (moving furniture, a hike, yard work). */
export const ACTIVITY_KEY = 'activity'

/**
 * Log a finished activity (anything active that isn't a program workout) as a done session with cardio minutes.
 * If the date's planned day is cardio and nothing is logged for it yet, the activity counts as that cardio session.
 */
export async function logActivity(program: Program, settings: Settings, date: string, what: string, minutes: number, notes?: string): Promise<number> {
  const planned = dayFor(program, date, settings.schedule)
  const cardioDay = planned && (planned.kind === 'cardio' || planned.kind === 'optional-cardio') ? planned : undefined
  const existing = cardioDay ? await db.sessions.where('date').equals(date).filter((s) => s.dayKey === cardioDay.key).first() : undefined
  const end = date === ymd() ? new Date() : new Date(`${date}T18:00:00`)
  const session: WorkoutSession = {
    dayKey: cardioDay && !existing?.cardio?.done ? cardioDay.key : ACTIVITY_KEY,
    name: what,
    programName: program.name,
    date,
    startedAt: new Date(end.getTime() - minutes * 60000).toISOString(),
    finishedAt: end.toISOString(),
    status: 'done',
    week: programWeek(settings.programStart, date),
    exercises: [],
    cardio: { modality: what, minutes, distance: null, avgHr: null, done: true },
    notes: notes || undefined,
  }
  if (existing?.id != null && !existing.cardio?.done) {
    await db.sessions.put({ ...existing, ...session, id: existing.id, uid: existing.uid })
    return existing.id
  }
  return db.sessions.add(session)
}
