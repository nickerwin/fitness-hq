// ---------- Sync ----------

/** Fields every synced record carries. */
export interface SyncFields {
  /** Stable id shared across devices (tables with auto-increment ids). */
  uid?: string
  /** Last modified, ms since epoch. */
  _mt?: number
}

// ---------- Training ----------

export type SuggestTrend = 'up' | 'hold' | 'down' | 'deload' | 'new'

export type DayKind = 'strength' | 'cardio' | 'optional-cardio' | 'rest'

/** One prescribed exercise inside a workout template. */
export interface ExercisePrescription {
  name: string
  equipment?: string
  muscle?: string
  sets: number
  repsMin: number
  repsMax: number
  restSec: number
  rir?: number
  warmupSets?: number
  startWeight?: number | null
  startWeightIsEstimate?: boolean
  perSide?: boolean
  compound?: boolean
  notes?: string
  supersetGroup?: string | null
  substitutions?: string[]
  /** Lake House mode: what replaces this exercise there. Missing fields keep the home values. */
  lakeHouse?: LakeHouseSwap
}

/** A Lake House swap: same slot and movement pattern, lake-house equipment. */
export interface LakeHouseSwap {
  name?: string
  equipment?: string
  sets?: number
  repsMin?: number
  repsMax?: number
  restSec?: number
  startWeight?: number | null
  startWeightIsEstimate?: boolean
  perSide?: boolean
  notes?: string
}

/** Where a workout happens. Missing means the home gym. */
export type Location = 'home' | 'lake'

export interface WarmupMove {
  name: string
  dose: string
  cue?: string
}

export interface ProgramDay {
  key: string
  name: string
  /** 1 = Monday … 7 = Sunday */
  weekday: number
  kind: DayKind
  warmup?: string
  /** A short routine done before the first lift, ticked off in the workout. */
  warmupRoutine?: WarmupMove[]
  notes?: string
  exercises: ExercisePrescription[]
  cardio?: {
    modality: string
    minutes: number
    minutesMax?: number
    hrLow?: number
    hrHigh?: number
    distanceMiles?: number
    notes?: string
    /** Lake House mode replacements for the modality and notes. */
    lakeHouse?: { modality?: string; notes?: string }
  }
}

export interface WeekPlan {
  week: number
  block: number
  rirCompound: number
  rirIsolation: number
  deload: boolean
  setsMultiplier: number
  loadMultiplier: number
}

/** Import format shared with the program-design thread (program.json). */
export interface Program {
  version: 1
  /** Bumped when the built-in program changes, so devices update their copy. */
  revision?: number
  name: string
  progression?: string
  deload?: string
  weeks?: number
  weekPlan?: WeekPlan[]
  steps?: { weeks: [number, number]; dailyTarget: number }[]
  gymSwapNote?: string
  /** Lake House equipment limits, shown in the app. */
  lakeHouse?: { maxDumbbell: number; equipment?: string[]; note?: string }
  tracking?: string[]
  nutrition?: { kcal: number; proteinG: number; carbsG: number; fatG: number; adjustmentRule?: string }
  days: ProgramDay[]
}

export interface StoredProgram extends Program, SyncFields {
  id?: number
  importedAt: string
  active: 0 | 1
}

export interface LoggedSet {
  /** 'W' = warm-up, 'N' = normal working set */
  type: 'W' | 'N'
  targetRepsMin?: number
  targetRepsMax?: number
  reps: number | null
  weight: number | null
  rir?: number | null
  done: boolean
  completedAt?: string
  /** Suggested values shown as placeholders; adopted when a set is checked with an empty field */
  suggestWeight?: number | null
  suggestReps?: number | null
  /** Same set from the previous session of this exercise */
  prevWeight?: number | null
  prevReps?: number | null
}

export interface LoggedExercise {
  name: string
  /** Why the app suggested today's weight (auto progression) */
  suggestReason?: string
  /** 'up' | 'hold' | 'down' | 'deload' | 'new' */
  suggestTrend?: SuggestTrend
  restSec: number
  supersetGroup?: string | null
  targetRir?: number
  notes?: string
  /** The prescription actually used (the Lake House swap when in Lake House mode). */
  prescription?: ExercisePrescription
  /** Lake House sessions: the home exercise this one replaced. */
  homeName?: string
  sets: LoggedSet[]
}

export interface WorkoutSession extends SyncFields {
  id?: number
  dayKey: string
  name: string
  programName: string
  date: string // YYYY-MM-DD
  startedAt: string
  finishedAt?: string
  status: 'active' | 'done'
  week?: number
  /** 'lake' for Lake House workouts. Missing means the home gym. */
  location?: Location
  exercises: LoggedExercise[]
  cardio?: { modality: string; minutes: number | null; distance?: number | null; avgHr?: number | null; done: boolean }
  notes?: string
  /** Indexes of warm-up moves ticked off. */
  warmupDone?: number[]
}

// ---------- Nutrition ----------

export type Slot = 'meal1' | 'snack1' | 'meal2' | 'snack2'

export interface Ingredient {
  item: string
  qty: number
  unit: string
  aisle: Aisle
  /** Key into FOODS (src/data/foods.ts) for pricing and macros. */
  food?: string
  /** Grocery note e.g. "certified GF" */
  note?: string
}

export type Aisle =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Pantry & Grains'
  | 'Frozen'
  | 'Supplements'
  | 'Condiments & Oils'
  | 'Nuts & Snacks'

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface Recipe extends Macros {
  id: string
  name: string
  slot: Slot
  minutes: number
  ingredients: Ingredient[]
  steps: string[]
  tags?: string[]
  /** Heart-health estimates for one portion: fiber (g), saturated fat (g), sodium (mg, before added salt). */
  fiber?: number
  satFat?: number
  sodium?: number
}

/** A planned week: weekStart (Monday YYYY-MM-DD) -> 7 days x 4 slots of recipe ids */
export interface PlannedWeek extends SyncFields {
  weekStart: string
  days: Record<Slot, string>[]
}

export interface FoodEntry extends Macros, SyncFields {
  id?: number
  date: string
  slot: Slot | 'other'
  name: string
  recipeId?: string
  servings: number
  createdAt: string
}

export interface GroceryCheck extends SyncFields {
  key: string // `${weekStart}|${item}|${unit}`
  checked: boolean
}

// ---------- Body ----------

export interface Measurement extends SyncFields {
  id?: number
  date: string
  weight?: number | null
  waist?: number | null
  steps?: number | null
  note?: string
}

export interface Settings extends SyncFields {
  key: 'settings'
  targets: Macros
  /** Monday (YYYY-MM-DD) of program week 1 */
  programStart: string
  useSubstitutes: boolean
  /** Lake House mode: swap workouts to the lake-house equipment. */
  lakeHouse?: boolean
  /**
   * Days moved off the program's normal weekday: date (YYYY-MM-DD) -> program day key.
   * Written in pairs when two days are swapped. Dates without an entry follow the program.
   */
  schedule?: Record<string, string>
  /** Who the meal plan and grocery list feed, and the weekly budget. */
  household?: {
    partner: boolean
    portion: number
    partnerSnacks: boolean
    /** She eats weekday lunches from the batches too. */
    partnerLunches?: boolean
    budget: number
    /** True once Nick picked her portion himself (otherwise the app default applies). */
    portionSet?: boolean
  }
}

// ---------- Weekly check-in ----------

export interface Checkin extends SyncFields {
  /** Monday (YYYY-MM-DD) of the week being reviewed */
  weekStart: string
  /** 1 (bad) … 5 (great) */
  energy?: number | null
  sleep?: number | null
  hunger?: number | null
  sleepHours?: number | null
  photos?: boolean
  notes?: string
  completedAt?: string
}

// ---------- Coach ----------

/**
 * Written by the coach (Claude) through the coach key, synced like everything else.
 * key "override:<exercise>"  → next session's weight for that exercise
 * key "summary:<session uid>" → post-workout analysis
 * key "daily:<YYYY-MM-DD>"      → morning recap of the day before (food + workout), shown that day
 * key "targets"               → new daily calorie/macro targets
 */
export interface CoachRecord extends SyncFields {
  key: string
  setAt: string
  exercise?: string
  weight?: number | null
  reps?: number | null
  note?: string
  sessionUid?: string
  /** daily recap: the day it covers */
  forDate?: string
  title?: string
  body?: string
  kcal?: number
  protein?: number
  carbs?: number
  fat?: number
}
