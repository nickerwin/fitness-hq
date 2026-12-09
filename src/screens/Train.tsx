import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../db'
import { saveSettings, useProgram, useSettings } from '../hooks'
import { LargeTitle, NavBar, Row, Section, Segmented, Sheet, useToast } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { addDays, fmtDate, isoWeekday, mondayOf, WEEKDAY_LONG, WEEKDAY_SHORT, ymd } from '../lib/dates'
import { bestSet, cardioFor, dayFor, type GymMode, isMoved, programWeek, resetWeekSchedule, swapSchedule, resolveExercise, sessionStats, setScore, suggestFor, weekPlanFor } from '../lib/training'
import { ACTIVITY_KEY, doneHistory, logActivity, startWorkout } from '../lib/actions'
import type { ExercisePrescription, Program, ProgramDay, WorkoutSession } from '../types'
import { WarmupCard } from '../components/WarmupCard'
import { TrendPill } from './Workout'

const kindColor: Record<string, string> = {
  strength: 'var(--train)',
  cardio: 'var(--blue)',
  'optional-cardio': 'var(--carbs)',
  rest: 'var(--text-3)',
}

export function dayLabel(d: ProgramDay, mode: GymMode = { useSubstitutes: false }) {
  if (d.kind === 'strength') return `${d.exercises.length} exercises`
  const c = cardioFor(d, mode)
  if (c) return `${c.minutes}${c.minutesMax ? `–${c.minutesMax}` : ''} min ${c.modality}`
  return d.notes || 'Recovery'
}

/** Shows a weight; 0 lb on a bodyweight move reads as BW. */
export const fmtLoad = (w: number | null | undefined, equipment?: string) => (w == null ? '' : w === 0 && equipment === 'bodyweight' ? 'BW' : `${w} lb`)

/** Home gym / Lake House switch. Lake House swaps every workout to the gear there. */
export function LocationCard({ program }: { program: Program }) {
  const settings = useSettings()
  const lake = !!settings.lakeHouse
  const max = program.lakeHouse?.maxDumbbell ?? 60
  return (
    <div className="card" style={{ marginTop: 8 }}>
      <div className="card-head">Training at</div>
      <Segmented
        value={lake ? 'lake' : 'home'}
        options={[
          { value: 'home', label: settings.useSubstitutes ? 'Full Gym' : 'Home Gym' },
          { value: 'lake', label: 'Lake House' },
        ]}
        onChange={(v) => saveSettings({ lakeHouse: v === 'lake' })}
      />
      <div className="footnote">
        {lake
          ? `Workouts use ${program.lakeHouse?.equipment?.join(', ') ?? `dumbbells up to ${max} lb`}. Past ${max} lb the app keeps ${max} and adds reps or a slower tempo. Capped dumbbell work never lowers your home weights.`
          : 'Switch to Lake House when you train there. Each exercise swaps to one with the same movement and rep target.'}
      </div>
    </div>
  )
}

export default function Train() {
  const program = useProgram()
  const settings = useSettings()
  const nav = useNavigate()
  const today = ymd()
  const monday = mondayOf(today)
  const week = programWeek(settings.programStart, today)
  const plan = program ? weekPlanFor(program, week) : undefined
  const weekSessions = useLiveQuery(() => db.sessions.where('date').between(monday, addDays(monday, 6), true, true).toArray(), [monday]) ?? []
  const recent = useLiveQuery(async () => (await db.sessions.where('status').equals('done').sortBy('startedAt')).reverse().slice(0, 12), []) ?? []
  // Swap mode: null = off, '' = on with nothing picked yet, a date = first day picked.
  const [swapFrom, setSwapFrom] = useState<string | null>(null)
  const [logging, setLogging] = useState(false)
  const [toast, show] = useToast()
  const weekRef = useRef<HTMLDivElement>(null)

  if (!program) return null
  const schedule = settings.schedule
  const todayDay = dayFor(program, today, schedule)
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const movedThisWeek = dates.some((d) => isMoved(program, d, schedule))
  // A day with a logged session for its planned workout stays put.
  const locked = (date: string) => {
    const d = dayFor(program, date, schedule)
    return weekSessions.some((x) => x.date === date && x.dayKey === d?.key)
  }

  const go = async (d: ProgramDay) => {
    const id = await startWorkout(program, d, today, settings)
    nav(`/workout/${id}`)
  }

  const pick = async (date: string) => {
    if (swapFrom == null || locked(date)) return
    if (!swapFrom) return setSwapFrom(date)
    if (swapFrom === date) return setSwapFrom('')
    const a = dayFor(program, swapFrom, schedule)
    const b = dayFor(program, date, schedule)
    await saveSettings({ schedule: swapSchedule(program, schedule, swapFrom, date) })
    setSwapFrom(null)
    show(`${a?.name ?? 'Day'} moved to ${fmtDate(date, { weekday: 'short' })}, ${b?.name ?? 'day'} to ${fmtDate(swapFrom, { weekday: 'short' })}`)
  }

  const startSwap = (from: string) => {
    setSwapFrom(from)
    weekRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="page">
      <LargeTitle eyebrow={program.name} title="Train" />
      {plan && (
        <div className="card">
          <div className="row num" style={{ justifyContent: 'space-between' }}>
            <div>
              <div className="footnote">Week</div>
              <div className="mid">
                {week < 1 ? '—' : week}
                <small>/ {program.weeks ?? 12}</small>
              </div>
            </div>
            <div>
              <div className="footnote">Block</div>
              <div className="mid">{plan.block}</div>
            </div>
            <div>
              <div className="footnote">RIR big / small</div>
              <div className="mid">
                {plan.rirCompound} / {plan.rirIsolation}
              </div>
            </div>
          </div>
          {plan.deload && <div className="banner">Deload week: half the sets at about 90% of last week's weights. Suggested weights are already adjusted.</div>}
          {week < 1 && <div className="banner">Your program starts {fmtDate(settings.programStart, { weekday: 'long', month: 'short', day: 'numeric' })}.</div>}
        </div>
      )}

      <LocationCard program={program} />

      {todayDay && (
        <div className="card" style={{ marginTop: 8 }}>
          <div className="card-head" style={{ color: kindColor[todayDay.kind] }}>
            Today · {todayDay.name}
            {isMoved(program, today, schedule) && <span className="pill" style={{ marginLeft: 'auto' }}>Moved from {WEEKDAY_SHORT[todayDay.weekday - 1]}</span>}
          </div>
          <div className="footnote" style={{ margin: todayDay.kind === 'rest' ? '4px 0 0' : '4px 0 12px' }}>
            {dayLabel(todayDay, settings)}
            {todayDay.notes && todayDay.kind !== 'rest' ? ` · ${todayDay.notes}` : ''}
          </div>
          {todayDay.kind !== 'rest' && <TodayButton day={todayDay} sessions={weekSessions.filter((s) => s.date === today)} onStart={() => go(todayDay)} />}
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
            {!locked(today) ? (
              <button className="navbtn" style={{ padding: '4px 0', fontSize: 15 }} onClick={() => startSwap(today)}>
                Swap with another day
              </button>
            ) : (
              <span />
            )}
            <button className="navbtn" style={{ padding: '4px 0', fontSize: 15 }} onClick={() => setLogging(true)}>
              Log an activity
            </button>
          </div>
        </div>
      )}

      <div ref={weekRef} style={{ scrollMarginTop: 60 }}>
        <div className="section-title">
          <h2>This Week</h2>
          <button className="navbtn" style={{ padding: 0, fontSize: 15 }} onClick={() => setSwapFrom(swapFrom == null ? '' : null)}>
            {swapFrom == null ? 'Swap Days' : 'Done'}
          </button>
        </div>
        {swapFrom != null && (
          <div className="banner" style={{ marginTop: 0, marginBottom: 8 }}>
            {swapFrom
              ? `Now tap the day to trade ${dayFor(program, swapFrom, schedule)?.name ?? 'it'} with.`
              : 'Tap two days to trade their workouts. Days you already logged stay put.'}
          </div>
        )}
        <div className="list">
          {dates.map((date) => {
            const d = dayFor(program, date, schedule)
            if (!d) return null
            const s = weekSessions.find((x) => x.date === date && x.dayKey === d.key)
            const extras = weekSessions.filter((x) => x.date === date && x.dayKey === ACTIVITY_KEY && x.status === 'done')
            const status = s?.status === 'done' ? '✓ Done' : s ? 'In progress' : extras.length ? '✓ Active' : date < today && d.kind === 'strength' ? 'Missed' : ''
            const moved = d.weekday !== isoWeekday(date)
            const wd = WEEKDAY_SHORT[isoWeekday(date) - 1]
            const body = (
              <>
                <div className="row">
                  <span style={{ width: 8, height: 8, borderRadius: 4, background: kindColor[d.kind], flex: 'none' }} />
                  <span>
                    <span className="muted" style={{ fontSize: 15, marginRight: 6 }}>
                      {wd}
                    </span>
                    {d.name}
                    {moved && <span className="pill blue" style={{ marginLeft: 8 }}>Moved</span>}
                  </span>
                </div>
                <div className="sub" style={{ marginLeft: 16 }}>
                  {dayLabel(d, settings)}
                  {extras.map((x) => ` · ${x.name}${x.cardio?.minutes ? ` ${fmtMinutes(x.cardio.minutes)}` : ''}`).join('')}
                </div>
              </>
            )
            if (swapFrom != null) {
              const isLocked = locked(date)
              const picked = swapFrom === date
              return (
                <button
                  key={date}
                  className="list-item"
                  onClick={() => pick(date)}
                  disabled={isLocked}
                  style={{ opacity: isLocked ? 0.45 : 1, background: picked ? 'color-mix(in srgb, var(--blue) 12%, transparent)' : undefined }}
                >
                  <div className="grow">{body}</div>
                  <div className="trail">{isLocked ? status : picked ? <span style={{ color: 'var(--blue)', fontWeight: 600 }}>Selected</span> : <span style={{ color: 'var(--blue)' }}>{swapFrom ? 'Swap here' : 'Pick'}</span>}</div>
                </button>
              )
            }
            return (
              <Row key={date} to={s?.id ? `/workout/${s.id}` : `/day/${d.key}`} trail={<span style={{ color: status.startsWith('✓') ? 'var(--nutri)' : undefined }}>{status}</span>}>
                {body}
              </Row>
            )
          })}
        </div>
        {movedThisWeek && swapFrom == null && (
          <button className="navbtn" style={{ fontSize: 15, padding: '8px 4px' }} onClick={() => saveSettings({ schedule: resetWeekSchedule(schedule, monday) })}>
            Reset to the normal schedule
          </button>
        )}
        <button className="btn secondary" style={{ marginTop: 8 }} onClick={() => setLogging(true)}>
          Log an Activity
        </button>
        <div className="footnote" style={{ padding: '6px 4px 0' }}>For active days outside the program, like a hike, yard work or moving furniture. On a cardio day it counts as that day's cardio.</div>
      </div>

      <Section title="History">
        {recent.length === 0 ? (
          <div className="list">
            <div className="empty">Finished workouts show up here with every set you logged.</div>
          </div>
        ) : (
          <div className="list">
            {recent.map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </div>
        )}
      </Section>

      <Section title="Exercises">
        <div className="list">
          {program.days
            .flatMap((d) => d.exercises)
            .map((ex) => resolveExercise(ex, settings).name)
            .filter((name, i, all) => all.indexOf(name) === i)
            .map((name) => (
              <Row key={name} to={`/exercise/${encodeURIComponent(name)}`}>
                {name}
              </Row>
            ))}
        </div>
      </Section>
      {logging && <LogActivitySheet program={program} onClose={() => setLogging(false)} onSaved={(m) => show(m)} />}
      {toast}
    </div>
  )
}

/** 240 -> "4 hr", 90 -> "1 hr 30 min", 45 -> "45 min" */
export function fmtMinutes(m: number) {
  const h = Math.floor(m / 60)
  const r = Math.round(m % 60)
  return h ? `${h} hr${r ? ` ${r} min` : ''}` : `${r} min`
}

const ACTIVITY_PRESETS = ['Walk', 'Hike', 'Yard work', 'Moving furniture', 'Sports', 'Bike ride']
const TIME_PRESETS = [30, 60, 120, 240]

export function LogActivitySheet({ program, onClose, onSaved }: { program: Program; onClose: () => void; onSaved?: (msg: string) => void }) {
  const settings = useSettings()
  const [what, setWhat] = useState('')
  const [minutes, setMinutes] = useState('')
  const [date, setDate] = useState(ymd())
  const [notes, setNotes] = useState('')
  const mins = Number(minutes)
  const ok = what.trim() !== '' && mins > 0
  const planned = dayFor(program, date, settings.schedule)
  const save = async () => {
    if (!ok) return
    await logActivity(program, settings, date, what.trim(), mins, notes.trim())
    onSaved?.(`${what.trim()} logged`)
    onClose()
  }
  const chip = (on: boolean) => ({ background: on ? 'var(--blue)' : undefined, color: on ? '#fff' : undefined })
  return (
    <Sheet title="Log Activity" onClose={onClose} action={<button className="navbtn bold" onClick={save} disabled={!ok} style={{ opacity: ok ? 1 : 0.4 }}>Save</button>}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 12px' }}>
        {ACTIVITY_PRESETS.map((a) => (
          <button key={a} className="btn small secondary" style={chip(what === a)} onClick={() => setWhat(a)}>
            {a}
          </button>
        ))}
      </div>
      <div className="list">
        <div className="field">
          <label>Activity</label>
          <input placeholder="What you did" value={what} onChange={(e) => setWhat(e.target.value)} />
        </div>
        <div className="field">
          <label>Minutes</label>
          <input inputMode="numeric" placeholder="240" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))} />
        </div>
        <div className="field">
          <label>Date</label>
          <input type="date" value={date} max={ymd()} onChange={(e) => setDate(e.target.value || ymd())} />
        </div>
        <div className="field">
          <label>Notes</label>
          <input placeholder="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0 0' }}>
        {TIME_PRESETS.map((m) => (
          <button key={m} className="btn small secondary" style={chip(mins === m)} onClick={() => setMinutes(String(m))}>
            {fmtMinutes(m)}
          </button>
        ))}
      </div>
      <p className="footnote" style={{ padding: '12px 4px' }}>
        {planned && (planned.kind === 'cardio' || planned.kind === 'optional-cardio')
          ? `This counts as ${fmtDate(date, { weekday: 'long' })}'s ${planned.name.toLowerCase()}.`
          : planned?.kind === 'strength'
            ? `${fmtDate(date, { weekday: 'long' })} is still ${planned.name}. To do it another day, use Swap Days.`
            : 'Logged as extra activity. The coach sees it in your recap.'}
      </p>
    </Sheet>
  )
}

function TodayButton({ day, sessions, onStart }: { day: ProgramDay; sessions: WorkoutSession[]; onStart: () => void }) {
  const s = sessions.find((x) => x.dayKey === day.key)
  if (s?.status === 'done')
    return (
      <Link to={`/workout/${s.id}`} className="btn secondary">
        ✓ Completed · View
      </Link>
    )
  return (
    <button className="btn train" onClick={onStart}>
      {s ? 'Resume Workout' : day.kind === 'strength' ? 'Start Workout' : 'Log Cardio'}
    </button>
  )
}

export function SessionRow({ s }: { s: WorkoutSession }) {
  const st = sessionStats(s)
  const mins = s.finishedAt ? Math.round((new Date(s.finishedAt).getTime() - new Date(s.startedAt).getTime()) / 60000) : null
  return (
    <Row to={`/workout/${s.id}`} trail={fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' })}>
      <div>
        {s.name}
        {s.location === 'lake' && <span className="pill" style={{ marginLeft: 8 }}>Lake House</span>}
      </div>
      <div className="sub num">
        {st.setsTotal ? `${st.setsDone} sets · ${st.volume.toLocaleString()} lb` : s.cardio?.minutes ? fmtMinutes(s.cardio.minutes) : ''}
        {mins != null && st.setsTotal ? ` · ${mins} min` : ''}
      </div>
    </Row>
  )
}

export function DayPreview() {
  const { key } = useParams()
  const program = useProgram()
  const settings = useSettings()
  const nav = useNavigate()
  const history = useLiveQuery(() => doneHistory(), [])
  const coach = useLiveQuery(async () => new Map((await db.coach.toArray()).map((c) => [c.key, c])), [])
  if (!program) return null
  const d = program.days.find((x) => x.key === key)
  if (!d) return <NavBar title="Not found" />
  const week = programWeek(settings.programStart, ymd())
  const plan = weekPlanFor(program, week)
  const sugFor = (ex: ExercisePrescription) => suggestFor(program, ex, history ?? [], plan, settings, coach)
  const cardio = cardioFor(d, settings)
  const start = async () => {
    const id = await startWorkout(program, d, ymd(), settings)
    nav(`/workout/${id}`, { replace: true })
  }
  return (
    <>
      <NavBar title={d.name} back="Train" />
      <div className="page">
        <div className="wo-head">
          <div className="eyebrow">{WEEKDAY_LONG[d.weekday - 1]}</div>
          <h1>{d.name}</h1>
          {d.notes && <div className="footnote" style={{ marginTop: 4 }}>{d.notes}</div>}
        </div>
        {d.kind !== 'rest' && <LocationCard program={program} />}
        <WarmupCard day={d} style={{ marginTop: 8 }} />
        {d.exercises.length > 0 && (
          <Section title="Exercises">
            <div className="list">
              {d.exercises.map((home) => {
                const ex = resolveExercise(home, settings)
                const sets = Math.max(1, Math.ceil(ex.sets * plan.setsMultiplier))
                const sug = sugFor(ex)
                return (
                  <Row
                    key={home.name}
                    to={`/exercise/${encodeURIComponent(ex.name)}`}
                    trail={
                      <span className="num" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <span>
                          {sug.weight != null ? `${fmtLoad(sug.weight, ex.equipment)} · ` : ''}
                          {sets} × {sug.reps ?? (ex.repsMin === ex.repsMax ? ex.repsMin : `${ex.repsMin}–${ex.repsMax}`)}
                        </span>
                        <TrendPill trend={sug.trend} />
                      </span>
                    }
                  >
                    <div>{ex.name}</div>
                    {ex.name !== home.name && settings.lakeHouse && <div className="sub">Replaces {home.name}</div>}
                    <div className="sub num">
                      {ex.muscle} · rest {Math.round(ex.restSec / 60 * 10) / 10} min · RIR {ex.compound ? plan.rirCompound : plan.rirIsolation}
                      {ex.supersetGroup ? ` · superset ${ex.supersetGroup}` : ''}
                    </div>
                  </Row>
                )
              })}
            </div>
          </Section>
        )}
        {cardio && (
          <div className="card" style={{ marginTop: 8 }}>
            <div className="card-head" style={{ textTransform: 'capitalize' }}>{cardio.modality}</div>
            <div className="footnote" style={{ marginTop: 4 }}>{cardio.notes}</div>
          </div>
        )}
        {d.kind !== 'rest' && (
          <button className="btn train" style={{ marginTop: 20 }} onClick={start}>
            {d.kind === 'strength' ? 'Start Workout Now' : 'Log Cardio Now'}
          </button>
        )}
        {program.progression && d.kind === 'strength' && (
          <Section title="How to Progress">
            <div className="card footnote" style={{ fontSize: 14 }}>{program.progression}</div>
          </Section>
        )}
      </div>
    </>
  )
}

export function ExerciseHistory() {
  const { name: raw } = useParams()
  const name = decodeURIComponent(raw ?? '')
  const program = useProgram()
  const sessions =
    useLiveQuery(async () => (await db.sessions.where('status').equals('done').sortBy('startedAt')).filter((s) => s.exercises.some((e) => e.name === name)), [name]) ?? []
  const presc = program?.days
    .flatMap((d) => d.exercises)
    .map((e) => (e.lakeHouse?.name === name ? resolveExercise(e, { useSubstitutes: false, lakeHouse: true }) : e))
    .find((e) => e.name === name || e.substitutions?.includes(name))
  const bw = presc?.equipment === 'bodyweight' && rowsAllBodyweight(sessions, name)
  const rows = sessions
    .map((s) => ({ s, e: s.exercises.find((x) => x.name === name)! }))
    .map((r) => ({ ...r, best: bestSet(r.e) }))
    .filter((r) => r.best)
  // Bodyweight moves trend by best reps; everything else by estimated 1RM.
  const score = (w: number, r: number) => (bw ? r : setScore(w, r))
  const pts = rows.map((r) => ({ x: r.s.date, y: Math.round(score(r.best!.weight!, r.best!.reps!)) }))
  const pr = rows.reduce<(typeof rows)[number] | undefined>((a, b) => (!a || score(b.best!.weight!, b.best!.reps!) > score(a.best!.weight!, a.best!.reps!) ? b : a), undefined)
  return (
    <>
      <NavBar title="" />
      <div className="page">
        <div className="wo-head">
          {presc?.muscle && <div className="eyebrow">{presc.muscle}</div>}
          <h1>{name}</h1>
          {presc && (
            <div className="footnote num" style={{ marginTop: 4 }}>
              {presc.sets} × {presc.repsMin}–{presc.repsMax} · rest {presc.restSec}s{presc.notes ? ` · ${presc.notes}` : ''}
            </div>
          )}
        </div>
        <div className="card" style={{ marginTop: 8 }}>
          <div className="card-head" style={{ color: 'var(--train)' }}>{bw ? 'Best set (reps)' : 'Estimated 1-rep max'}</div>
          {pr ? (
            <>
              <div className="big num" style={{ marginTop: 4 }}>
                {Math.round(score(pr.best!.weight!, pr.best!.reps!))}
                <small>{bw ? 'reps best' : 'lb best'}</small>
              </div>
              <div className="footnote num">
                {pr.best!.weight === 0 ? 'BW' : pr.best!.weight} × {pr.best!.reps} on {fmtDate(pr.s.date)}
              </div>
              <div style={{ marginTop: 12 }}>
                <LineChart points={pts} color="var(--train)" />
              </div>
            </>
          ) : (
            <div className="footnote" style={{ marginTop: 6 }}>Log this lift once to start the trend.</div>
          )}
        </div>
        <Section title="Sessions">
          {rows.length === 0 ? (
            <div className="list">
              <div className="empty">No sessions yet</div>
            </div>
          ) : (
            <div className="list">
              {[...rows].reverse().map(({ s, e }) => (
                <Link key={s.id} to={`/workout/${s.id}`} className="list-item" style={{ display: 'block' }}>
                  <div className="row">
                    <b style={{ fontSize: 15 }}>{fmtDate(s.date, { weekday: 'short', month: 'short', day: 'numeric' })}</b>
                    <span className="spacer" />
                    <span className="footnote">
                      {s.location === 'lake' ? 'Lake House · ' : ''}
                      {s.week ? `Week ${s.week}` : ''}
                    </span>
                  </div>
                  <div className="num" style={{ fontSize: 15, marginTop: 4, color: 'var(--text-2)' }}>
                    {e.sets
                      .filter((x) => x.done && x.type === 'N')
                      .map((x) => `${x.weight === 0 ? 'BW' : x.weight}×${x.reps}${x.rir != null ? ` @${x.rir}` : ''}`)
                      .join('   ')}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Section>
      </div>
    </>
  )
}

function rowsAllBodyweight(sessions: WorkoutSession[], name: string) {
  return sessions.every((s) => s.exercises.filter((e) => e.name === name).every((e) => e.sets.every((x) => !x.done || !x.weight)))
}
