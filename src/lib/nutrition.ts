import type { Aisle, FoodEntry, Macros, PlannedWeek, Slot } from '../types'
import { BASE_WEEK, RECIPE_BY_ID, SLOTS } from '../data/recipes'
import { FOOD, type Food, type FoodPack } from '../data/foods'

export const AISLE_ORDER: Aisle[] = [
  'Produce',
  'Meat & Seafood',
  'Dairy & Eggs',
  'Pantry & Grains',
  'Frozen',
  'Nuts & Snacks',
  'Condiments & Oils',
  'Supplements',
]

export function weekOrBase(weekStart: string, stored?: PlannedWeek): PlannedWeek {
  return stored ?? { weekStart, days: BASE_WEEK.map((d) => ({ ...d })) }
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export function entryMacros(e: FoodEntry): Macros {
  return { kcal: e.kcal * e.servings, protein: e.protein * e.servings, carbs: e.carbs * e.servings, fat: e.fat * e.servings }
}

export function dayPlanMacros(day: Record<Slot, string>): Macros {
  return sumMacros(SLOTS.map((s) => RECIPE_BY_ID[day[s]]).filter(Boolean))
}

/** Heart-health estimates for a planned day: fiber (g), saturated fat (g), sodium (mg, before added salt). */
export function dayPlanHeart(day: Record<Slot, string>): { fiber: number; satFat: number; sodium: number } {
  const rs = SLOTS.map((s) => RECIPE_BY_ID[day[s]]).filter(Boolean)
  const sum = (k: 'fiber' | 'satFat' | 'sodium') => rs.reduce((a, r) => a + (r[k] ?? 0), 0)
  return { fiber: Math.round(sum('fiber')), satFat: Math.round(sum('satFat')), sodium: Math.round(sum('sodium') / 10) * 10 }
}

/** Daily goals from Nick's Dec 2026 lipid panel and BP (see the doctor's plan). */
export const HEART_GOALS = { fiber: 35, satFat: 20, sodium: 2000 }

// ---------- Household ----------

export interface Household {
  /** Nick's fiancée eats from the plan too. */
  partner: boolean
  /** Her share of each shared meal, as a fraction of Nick's portion. Default ⅔: Nick says she eats between half and two-thirds of what he does (2026-12-29). */
  portion: number
  /** She also has the snacks, not just the meals. */
  partnerSnacks: boolean
  /** She takes weekday lunches from the batches too (off: weekday Meal 1 is Nick's only). */
  partnerLunches: boolean
  /** Weekly grocery budget in dollars. */
  budget: number
}

export const DEFAULT_HOUSEHOLD: Household = { partner: true, portion: 0.65, partnerSnacks: false, partnerLunches: false, budget: 300 }

/** Fill in defaults. A portion nobody picked by hand (the old 0.75 and 0.33 guesses) moves to the current default. */
export function resolveHousehold(stored?: Partial<Household> & { portionSet?: boolean }): Household {
  const h = { ...DEFAULT_HOUSEHOLD, ...stored }
  if (stored && !stored.portionSet) h.portion = DEFAULT_HOUSEHOLD.portion
  return h
}

/** How many Nick-size portions of a slot the household eats on a day (0 = Monday). */
export function slotServings(slot: Slot, h: Household, dayIdx = 5): number {
  const weekend = dayIdx >= 5
  const shared =
    h.partner &&
    (slot === 'meal2' || (slot === 'meal1' && (weekend || h.partnerLunches)) || (slot.startsWith('snack') && h.partnerSnacks))
  return 1 + (shared ? h.portion : 0)
}

/** A batch recipe cooked once and eaten on consecutive days in one slot. */
export interface BatchRun {
  recipeId: string
  slot: Slot
  /** Day indexes it is eaten on, in order (may wrap from Sunday to Monday). */
  days: number[]
  /** Day it is cooked: the first dinner night, or the night before the first lunch. */
  cookDay: number
  /** Nick-size portions the cook makes. */
  servings: number
  /** Lunches that are leftovers of a dinner batch: cooked with that dinner, not on their own night. */
  fromDinner?: boolean
  /** On a dinner run: how many next-day lunches it also covers. */
  lunches?: number
}

const isBatch = (id: string) => !!RECIPE_BY_ID[id]?.tags?.includes('batch')

export function batchRuns(week: PlannedWeek, h: Household): BatchRun[] {
  const runs: BatchRun[] = []
  for (const slot of ['meal1', 'meal2'] as Slot[]) {
    const id = (d: number) => RECIPE_BY_ID[week.days[(d + 7) % 7][slot]]?.id
    for (let d = 0; d < 7; d++) {
      const rid = id(d)
      if (!rid || !isBatch(rid) || id(d - 1) === rid) continue
      const days = [d]
      while (days.length < 7 && id(d + days.length) === rid) days.push((d + days.length) % 7)
      const cookDay = slot === 'meal2' ? d : (d + 6) % 7
      runs.push({ recipeId: rid, slot, days, cookDay, servings: days.reduce((a, x) => a + slotServings(slot, h, x), 0) })
    }
    // A batch that fills the whole week never has a start; treat Monday as the start.
    for (const rid of new Set(week.days.map((x) => x[slot]))) {
      if (isBatch(rid) && week.days.every((x) => RECIPE_BY_ID[x[slot]]?.id === RECIPE_BY_ID[rid]?.id) && !runs.some((r) => r.slot === slot)) {
        const days = [0, 1, 2, 3, 4, 5, 6]
        runs.push({ recipeId: RECIPE_BY_ID[rid].id, slot, days, cookDay: slot === 'meal2' ? 0 : 6, servings: days.reduce((a, x) => a + slotServings(slot, h, x), 0) })
      }
    }
  }
  // A lunch run that starts the day after a dinner of the same recipe is that dinner's leftovers.
  for (const lunch of runs.filter((r) => r.slot === 'meal1')) {
    const dinner = runs.find((r) => r.slot === 'meal2' && r.recipeId === lunch.recipeId && r.days.includes((lunch.days[0] + 6) % 7))
    if (!dinner) continue
    lunch.fromDinner = true
    lunch.cookDay = dinner.cookDay
    dinner.servings += lunch.servings
    dinner.lunches = (dinner.lunches ?? 0) + lunch.days.length
  }
  return runs
}

export function runAt(week: PlannedWeek, h: Household, dayIdx: number, slot: Slot): BatchRun | undefined {
  return batchRuns(week, h).find((r) => r.slot === slot && r.days.includes(dayIdx))
}

/** Portions one cook of this recipe makes in this week's plan (or one night for both if it isn't planned as a batch). */
export function batchServings(recipeId: string, h: Household, week?: PlannedWeek): number {
  const r = RECIPE_BY_ID[recipeId]
  if (!r) return 1
  const run = week && batchRuns(week, h).find((x) => x.recipeId === r.id && !x.fromDinner)
  return run ? run.servings : slotServings(r.slot, h)
}

/** True when this day's meal comes out of a batch cooked on an earlier night. */
export function isLeftover(week: PlannedWeek, dayIdx: number, slot: Slot = 'meal1', h: Household = DEFAULT_HOUSEHOLD): boolean {
  const run = runAt(week, h, dayIdx, slot)
  return !!run && run.cookDay !== dayIdx
}

// ---------- Grocery list ----------

export interface GroceryLine {
  key: string
  item: string
  /** What the plan uses, in `unit`. */
  qty: number
  unit: string
  aisle: Aisle
  notes: string[]
  uses: number
  food?: string
  /** Packages to pick up, e.g. "2 × 1 lb pack". */
  buy?: string
  /** What the packages hold, in `unit`. */
  buyQty?: number
  /** Shelf price of those packages. */
  shelfPrice?: number
  /** What this week is charged: the shelf price, or only the share used for items that keep. */
  cost?: number
  keeps?: boolean
  /** Part of this goes in the freezer for a later cook night. */
  freeze?: string
}

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Cheapest mix of packages that covers `need`. Coming up 3% short is fine: nobody weighs it. */
export function choosePacks(food: Food, need: number): { packs: [FoodPack, number][]; qty: number; price: number } {
  const sizes = [...food.sizes].sort((a, b) => b.qty - a.qty)
  const target = need * 0.97
  let best: { packs: [FoodPack, number][]; qty: number; price: number; n: number } | null = null
  const walk = (k: number, got: number, price: number, n: number, acc: [FoodPack, number][]) => {
    if (best && price > best.price + 1e-9) return
    if (got >= target) {
      if (!best || price < best.price - 1e-9 || n < best.n) best = { packs: acc.filter((x) => x[1] > 0), qty: got, price, n }
      return
    }
    if (k >= sizes.length) return
    const s = sizes[k]
    const max = Math.ceil((target - got) / s.qty)
    for (let c = max; c >= 0; c--) walk(k + 1, got + c * s.qty, price + c * s.price, n + c, [...acc, [s, c]])
  }
  walk(0, 0, 0, 0, [])
  const b = best ?? { packs: [], qty: 0, price: 0 }
  return { packs: b.packs, qty: b.qty, price: +b.price.toFixed(2) }
}

function priceLine(line: GroceryLine) {
  const food = line.food ? FOOD[line.food] : undefined
  if (!food || line.qty <= 0) return
  const { packs, qty, price } = choosePacks(food, line.qty)
  line.buy = packs.map(([p, c]) => (c > 1 ? `${c} × ${p.label}` : p.label)).join(' + ')
  line.buyQty = qty
  line.shelfPrice = price
  line.keeps = !!food.keeps
  if (food.keeps) {
    const unitPrice = Math.min(...food.sizes.map((s) => s.price / s.qty))
    line.cost = Math.min(price, +(line.qty * unitPrice).toFixed(2))
  } else line.cost = price
}

/** Aggregate a week's planned meals (optionally only some days) into a priced grocery list for the household. */
export function groceryFor(
  week: PlannedWeek,
  dayIdx: number[] = [0, 1, 2, 3, 4, 5, 6],
  household: Household = DEFAULT_HOUSEHOLD,
): GroceryLine[] {
  const map = new Map<string, GroceryLine>()
  for (const di of dayIdx) {
    const day = week.days[di]
    for (const slot of SLOTS) {
      const rec = RECIPE_BY_ID[day[slot]]
      if (!rec) continue
      const mult = slotServings(slot, household, di)
      for (const ing of rec.ingredients) {
        const k = `${ing.item}|${ing.unit}`
        const line = map.get(k) ?? { key: `${week.weekStart}|${k}`, item: ing.item, qty: 0, unit: ing.unit, aisle: ing.aisle, notes: [], uses: 0, food: ing.food }
        line.qty += ing.qty * mult
        line.uses++
        map.set(k, line)
      }
    }
  }
  // Meat for cooks later in the week goes in the freezer on shopping day (Sunday).
  const freeze = new Map<string, { qty: number; days: Set<number> }>()
  const cooks: { recipeId: string; day: number; servings: number }[] = batchRuns(week, household)
    .filter((r) => r.days.some((d) => dayIdx.includes(d)))
    .map((r) => ({ recipeId: r.recipeId, day: r.cookDay, servings: r.days.filter((d) => dayIdx.includes(d)).reduce((a, d) => a + slotServings(r.slot, household, d), 0) }))
  for (const di of dayIdx)
    for (const slot of ['meal1', 'meal2'] as Slot[]) {
      const id = week.days[di][slot]
      if (RECIPE_BY_ID[id] && !isBatch(id)) cooks.push({ recipeId: id, day: di, servings: slotServings(slot, household, di) })
    }
  for (const c of cooks) {
    if (c.day < 2 || c.day > 5) continue // Sun–Tue cooks use fresh meat
    for (const ing of RECIPE_BY_ID[c.recipeId].ingredients) {
      const f = ing.food ? FOOD[ing.food] : undefined
      if (!f || f.keeps || f.aisle !== 'Meat & Seafood') continue
      const k = `${ing.item}|${ing.unit}`
      const e = freeze.get(k) ?? { qty: 0, days: new Set<number>() }
      e.qty += ing.qty * c.servings
      e.days.add(c.day)
      freeze.set(k, e)
    }
  }
  for (const [k, e] of freeze) {
    const line = map.get(k)
    if (!line) continue
    const days = [...e.days].sort().map((d) => WEEKDAY_NAMES[d]).join(' and ')
    const amount = e.qty >= line.qty * 0.99 ? 'all of it' : fmtUse({ qty: e.qty, unit: line.unit })
    line.freeze = `${amount === 'all of it' ? 'All of it is' : `${amount} is`} for ${days}'s cook: buy it on a top-up trip that day, or freeze it on shopping day and thaw it the night before`
  }

  for (const line of map.values()) {
    const note = line.food ? FOOD[line.food].note : undefined
    if (note) line.notes.push(note)
    priceLine(line)
  }
  return [...map.values()].sort(
    (a, b) => AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.item.localeCompare(b.item),
  )
}

export function groceryTotals(lines: GroceryLine[]) {
  const sum = (ls: GroceryLine[], f: (l: GroceryLine) => number | undefined) => ls.reduce((a, l) => a + (f(l) ?? 0), 0)
  return {
    /** What the week really costs: fresh items in full, staples by the share used. */
    week: sum(lines, (l) => l.cost),
    /** Fresh items bought in full this week. */
    fresh: sum(lines.filter((l) => !l.keeps), (l) => l.shelfPrice),
    /** Share of staples (rice, oil, whey, frozen) used this week. */
    stocked: sum(lines.filter((l) => l.keeps), (l) => l.cost),
    /** Receipt if every staple had to be bought today too. */
    fullTrip: sum(lines, (l) => l.shelfPrice),
  }
}

export const money = (n: number) => `$${n.toFixed(2)}`

/** "1.4 lb" style amount for what the plan uses. */
export function fmtUse(line: Pick<GroceryLine, 'qty' | 'unit'>): string {
  if (line.unit === 'oz' && line.qty >= 16) return `${(line.qty / 16).toFixed(1).replace(/\.0$/, '')} lb`
  if (line.unit === 'g') return line.qty >= 454 ? `${(line.qty / 454).toFixed(1).replace(/\.0$/, '')} lb` : `${Math.round(line.qty)} g`
  return `${fmtQty(line.qty)} ${line.unit}`
}

const FRACTIONS: [number, string][] = [
  [0.125, '⅛'],
  [0.25, '¼'],
  [0.33, '⅓'],
  [0.5, '½'],
  [0.67, '⅔'],
  [0.75, '¾'],
]

export function fmtQty(q: number): string {
  const whole = Math.floor(q + 0.02)
  const frac = q - whole
  if (frac < 0.06) return String(whole)
  const f = FRACTIONS.reduce((best, cur) => (Math.abs(cur[0] - frac) < Math.abs(best[0] - frac) ? cur : best))
  if (Math.abs(f[0] - frac) > 0.06) return q.toFixed(1).replace(/\.0$/, '')
  return whole ? `${whole}${f[1]}` : f[1]
}
