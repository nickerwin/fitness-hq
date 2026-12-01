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

// ---------- Household ----------

export interface Household {
  /** Nick's fiancée eats from the plan too. */
  partner: boolean
  /** Her portion as a share of Nick's (0.75 = three-quarters). */
  portion: number
  /** She also has the snacks, not just the meals. */
  partnerSnacks: boolean
  /** Weekly grocery budget in dollars. */
  budget: number
}

export const DEFAULT_HOUSEHOLD: Household = { partner: true, portion: 0.75, partnerSnacks: false, budget: 300 }

/** How many Nick-size portions of a slot the household eats. */
export function slotServings(slot: Slot, h: Household): number {
  const shared = h.partner && (slot.startsWith('meal') || h.partnerSnacks)
  return 1 + (shared ? h.portion : 0)
}

/** How many Nick-size portions one cook of this recipe makes (batch dinners cover tomorrow's lunch too). */
export function batchServings(recipeId: string, h: Household): number {
  const r = RECIPE_BY_ID[recipeId]
  if (!r) return 1
  return slotServings(r.slot, h) * (r.tags?.includes('leftovers') ? 2 : 1)
}

/** True when this day's Meal 1 is last night's dinner (Monday looks back to Sunday). */
export function isLeftover(week: PlannedWeek, dayIdx: number): boolean {
  const prev = RECIPE_BY_ID[week.days[(dayIdx + 6) % 7].meal2]
  const cur = RECIPE_BY_ID[week.days[dayIdx].meal1]
  return !!cur?.tags?.includes('leftovers') && prev?.id === cur.id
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
}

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
      const mult = slotServings(slot, household)
      for (const ing of rec.ingredients) {
        const k = `${ing.item}|${ing.unit}`
        const line = map.get(k) ?? { key: `${week.weekStart}|${k}`, item: ing.item, qty: 0, unit: ing.unit, aisle: ing.aisle, notes: [], uses: 0, food: ing.food }
        line.qty += ing.qty * mult
        line.uses++
        map.set(k, line)
      }
    }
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
