// Prints Nick's daily macros and the priced household grocery list for the base week.
// Run: node --experimental-strip-types scripts/plan_check.mjs [portion] [partnerSnacks]
import { register } from 'node:module'

register(
  'data:text/javascript,' +
    encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  try { return await next(spec, ctx) } catch (e) {
    if (spec.startsWith('.') && !spec.endsWith('.ts')) return next(spec + '.ts', ctx)
    throw e
  }
}`),
)

const { BASE_WEEK, RECIPE_BY_ID } = await import('../src/data/recipes.ts')
const n = await import('../src/lib/nutrition.ts')

const portion = Number(process.argv[2] ?? 0.65)
const partnerSnacks = process.argv[3] === 'snacks'
const h = { ...n.DEFAULT_HOUSEHOLD, portion, partnerSnacks }
const week0 = { weekStart: '2026-11-30', days: BASE_WEEK }
for (const r of n.batchRuns(week0, h)) console.log('run', r.recipeId, r.slot, 'cook', r.cookDay, 'days', r.days.join(','), 'servings', r.servings.toFixed(2))
const week = { weekStart: '2026-11-30', days: BASE_WEEK }
const D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
let tot = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
for (let d = 0; d < 7; d++) {
  const m = n.dayPlanMacros(BASE_WEEK[d])
  for (const k in tot) tot[k] += m[k]
  const hx = ['fiber', 'satFat', 'sodium'].map((k) => Math.round(Object.values(BASE_WEEK[d]).reduce((a, id) => a + (RECIPE_BY_ID[id][k] ?? 0), 0)))
  console.log(D[d], m.kcal, 'kcal', m.protein + 'P', m.carbs + 'C', m.fat + 'F', '| fiber', hx[0], 'satFat', hx[1], 'sodium', hx[2])
}
console.log('avg', Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, Math.round(v / 7)])))
const lines = n.groceryFor(week, undefined, h)
for (const l of lines.filter((x) => x.freeze)) console.log("FREEZE", l.item, "->", l.freeze)
for (const l of lines)
  console.log(
    `${l.aisle.padEnd(18)} ${l.item.padEnd(36)} need ${n.fmtUse(l).padEnd(12)} buy ${(l.buy ?? '').padEnd(30)} ${l.keeps ? 'keeps' : '     '} spare ${((l.buyQty ?? 0) - l.qty).toFixed(2).padStart(7)} $${(l.cost ?? 0).toFixed(2)}`,
  )
console.log(n.groceryTotals(lines))
