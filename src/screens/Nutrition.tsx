import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { db } from '../db'
import { saveSettings, useHousehold, useSettings } from '../hooks'
import { Bar, LargeTitle, NavBar, Ring, Row, Section, Segmented, Sheet, useToast } from '../components/ui'
import { IconCheck, IconClock, IconPlus, IconTrash } from '../components/icons'
import { RECIPE_BY_ID, RECIPES, SLOT_LABEL, SLOTS } from '../data/recipes'
import { addDays, fmtDate, isoWeekday, mondayOf, WEEKDAY_LONG, WEEKDAY_SHORT, ymd } from '../lib/dates'
import { AISLE_ORDER, DEFAULT_HOUSEHOLD, HEART_GOALS, batchRuns, dayPlanHeart, batchServings, dayPlanMacros, entryMacros, fmtQty, fmtUse, groceryFor, groceryTotals, isLeftover, money, runAt, sumMacros, weekOrBase, type BatchRun, type GroceryLine, type Household } from '../lib/nutrition'
import type { FoodEntry, Macros, Recipe, Slot } from '../types'

type Tab = 'today' | 'plan' | 'grocery' | 'recipes'

export function usePlannedWeek(weekStart: string) {
  const stored = useLiveQuery(() => db.weeks.get(weekStart), [weekStart])
  return weekOrBase(weekStart, stored)
}

export async function logRecipe(date: string, slot: Slot, recipe: Recipe) {
  await db.food.add({
    date,
    slot,
    name: recipe.name,
    recipeId: recipe.id,
    servings: 1,
    kcal: recipe.kcal,
    protein: recipe.protein,
    carbs: recipe.carbs,
    fat: recipe.fat,
    createdAt: new Date().toISOString(),
  })
}

export default function Nutrition() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) ?? 'today'
  return (
    <div className="page">
      <LargeTitle eyebrow="Gluten-free · 2 meals + 2 snacks" title="Nutrition" />
      <Segmented<Tab>
        value={tab}
        onChange={(t) => setParams({ tab: t }, { replace: true })}
        options={[
          { value: 'today', label: 'Log' },
          { value: 'plan', label: 'Plan' },
          { value: 'grocery', label: 'Grocery' },
          { value: 'recipes', label: 'Recipes' },
        ]}
      />
      {tab === 'today' && <TodayLog />}
      {tab === 'plan' && <PlanWeek />}
      {tab === 'grocery' && <Grocery />}
      {tab === 'recipes' && <RecipeList />}
    </div>
  )
}

export function MacroCard({ eaten, targets, compact }: { eaten: Macros; targets: Macros; compact?: boolean }) {
  const left = targets.kcal - eaten.kcal
  return (
    <div className="card">
      <div className="rings">
        <Ring
          size={compact ? 84 : 104}
          stroke={compact ? 11 : 13}
          rings={[
            { value: eaten.kcal / targets.kcal, color: 'var(--nutri)' },
            { value: eaten.protein / targets.protein, color: 'var(--protein)' },
          ]}
        />
        <div className="ring-legend num">
          <div>
            <div className="l" style={{ color: 'var(--nutri)' }}>Calories</div>
            <div className="v">
              {Math.round(eaten.kcal).toLocaleString()}
              <small> / {targets.kcal.toLocaleString()} kcal</small>
            </div>
          </div>
          <div>
            <div className="l" style={{ color: 'var(--protein)' }}>Protein</div>
            <div className="v">
              {Math.round(eaten.protein)}
              <small> / {targets.protein} g</small>
            </div>
          </div>
        </div>
      </div>
      {!compact && (
        <div className="macro-grid num">
          <div>
            <div className="l">Carbs</div>
            <div className="v">
              {Math.round(eaten.carbs)}
              <span className="muted"> / {targets.carbs}g</span>
            </div>
            <Bar value={eaten.carbs / targets.carbs} color="var(--carbs)" />
          </div>
          <div>
            <div className="l">Fat</div>
            <div className="v">
              {Math.round(eaten.fat)}
              <span className="muted"> / {targets.fat}g</span>
            </div>
            <Bar value={eaten.fat / targets.fat} color="var(--fat)" />
          </div>
          <div>
            <div className="l">{left >= 0 ? 'Remaining' : 'Over'}</div>
            <div className="v">{Math.abs(Math.round(left)).toLocaleString()}</div>
            <Bar value={1 - Math.max(0, left) / targets.kcal} color="var(--nutri)" />
          </div>
        </div>
      )}
    </div>
  )
}

function TodayLog() {
  const settings = useSettings()
  const household = useHousehold()
  const [date, setDate] = useState(ymd())
  const entries = useLiveQuery(() => db.food.where('date').equals(date).toArray(), [date]) ?? []
  const week = usePlannedWeek(mondayOf(date))
  const planned = week.days[isoWeekday(date) - 1]
  const eaten = sumMacros(entries.map(entryMacros))
  const [adding, setAdding] = useState<Slot | 'other' | null>(null)
  const [toast, show] = useToast()

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <button className="navbtn" onClick={() => setDate(addDays(date, -1))}>‹ Prev</button>
        <b>{date === ymd() ? 'Today' : fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}</b>
        <button className="navbtn" onClick={() => setDate(addDays(date, 1))} disabled={date >= ymd()} style={{ opacity: date >= ymd() ? 0.3 : 1 }}>
          Next ›
        </button>
      </div>
      <MacroCard eaten={eaten} targets={settings.targets} />

      {SLOTS.map((slot) => {
        const rec = RECIPE_BY_ID[planned[slot]]
        const logged = entries.filter((e) => e.slot === slot)
        const ateIt = logged.some((e) => e.recipeId === rec?.id)
        return (
          <div key={slot}>
            <div className="section-title" style={{ marginTop: 18 }}>
              <h2 style={{ fontSize: 17 }}>{SLOT_LABEL[slot]}</h2>
              <button className="navbtn" style={{ fontSize: 15 }} onClick={() => setAdding(slot)}>
                <IconPlus size={16} /> Add
              </button>
            </div>
            <div className="list">
              {rec && !ateIt && (
                <div className="meal-slot">
                  <Link to={`/recipe/${rec.id}`} className="grow" style={{ color: 'inherit', flex: 1, minWidth: 0 }}>
                    <div className="slot" style={{ color: 'var(--text-2)' }}>Planned{isLeftover(week, isoWeekday(date) - 1, slot, household) ? ' · from the batch' : ''}</div>
                    <div className="name">{rec.name}</div>
                    <div className="mac num">
                      {rec.kcal} kcal · {rec.protein}P · {rec.carbs}C · {rec.fat}F
                    </div>
                  </Link>
                  <button
                    className="btn small"
                    style={{ background: 'var(--nutri)' }}
                    onClick={async () => {
                      await logRecipe(date, slot, rec)
                      show(`Logged ${rec.name}`)
                    }}
                  >
                    Ate it
                  </button>
                </div>
              )}
              {logged.map((e) => (
                <EntryRow key={e.id} e={e} />
              ))}
              {!rec && logged.length === 0 && <div className="empty" style={{ padding: 16 }}>Nothing logged</div>}
            </div>
          </div>
        )
      })}
      <div className="section-title" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: 17 }}>Other</h2>
        <button className="navbtn" style={{ fontSize: 15 }} onClick={() => setAdding('other')}>
          <IconPlus size={16} /> Add
        </button>
      </div>
      <div className="list">
        {entries.filter((e) => e.slot === 'other').map((e) => <EntryRow key={e.id} e={e} />)}
        {entries.filter((e) => e.slot === 'other').length === 0 && <div className="empty" style={{ padding: 16 }}>Beer, a snack off-plan, anything else</div>}
      </div>
      {adding && <AddFood date={date} slot={adding} onClose={() => setAdding(null)} onDone={(m) => { setAdding(null); show(m) }} />}
      {toast}
    </>
  )
}

function EntryRow({ e }: { e: FoodEntry }) {
  const m = entryMacros(e)
  return (
    <div className="meal-slot">
      <div className="circle on" style={{ width: 22, height: 22 }}>
        <IconCheck size={13} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="name">
          {e.name}
          {e.servings !== 1 ? ` × ${e.servings}` : ''}
        </div>
        <div className="mac num">
          {Math.round(m.kcal)} kcal · {Math.round(m.protein)}P · {Math.round(m.carbs)}C · {Math.round(m.fat)}F
        </div>
      </div>
      <button className="navbtn" aria-label="Delete entry" style={{ color: 'var(--text-3)' }} onClick={() => e.id && db.food.delete(e.id)}>
        <IconTrash size={18} />
      </button>
    </div>
  )
}

const QUICK: { name: string; m: Macros }[] = [
  { name: 'Starbucks Bacon & Gruyère Egg Bites (2)', m: { kcal: 300, protein: 19, carbs: 9, fat: 20 } },
  { name: 'Protein shake (1 scoop, water)', m: { kcal: 120, protein: 25, carbs: 3, fat: 1.5 } },
  { name: 'Beer, 12 oz', m: { kcal: 150, protein: 1.6, carbs: 13, fat: 0 } },
  { name: 'Light beer, 12 oz', m: { kcal: 100, protein: 1, carbs: 5, fat: 0 } },
  { name: 'Banana', m: { kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 } },
  { name: 'Greek yogurt, 1 cup nonfat', m: { kcal: 130, protein: 23, carbs: 9, fat: 0 } },
  { name: 'Eggs, 2 large', m: { kcal: 144, protein: 12.6, carbs: 0.8, fat: 9.5 } },
]

function AddFood({ date, slot, onClose, onDone }: { date: string; slot: Slot | 'other'; onClose: () => void; onDone: (msg: string) => void }) {
  const [mode, setMode] = useState<'recipes' | 'custom'>('recipes')
  const [f, setF] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '', servings: '1' })
  const recent = useLiveQuery(async () => {
    const all = await db.food.orderBy('id').reverse().limit(60).toArray()
    const seen = new Set<string>()
    return all.filter((e) => !e.recipeId && !seen.has(e.name) && seen.add(e.name)).slice(0, 8)
  }, []) ?? []
  const add = async (name: string, m: Macros, servings = 1, recipeId?: string) => {
    await db.food.add({ date, slot, name, recipeId, servings, ...m, createdAt: new Date().toISOString() })
    onDone(`Logged ${name}`)
  }
  const n = (s: string) => Number(s) || 0
  const valid = f.name.trim() && n(f.kcal) > 0
  return (
    <Sheet
      title={slot === 'other' ? 'Add Food' : `Add to ${SLOT_LABEL[slot]}`}
      onClose={onClose}
      action={
        mode === 'custom' ? (
          <button className="navbtn bold" disabled={!valid} style={{ opacity: valid ? 1 : 0.4 }} onClick={() => add(f.name.trim(), { kcal: n(f.kcal), protein: n(f.protein), carbs: n(f.carbs), fat: n(f.fat) }, n(f.servings) || 1)}>
            Add
          </button>
        ) : null
      }
    >
      <Segmented value={mode} onChange={setMode} options={[{ value: 'recipes', label: 'Plan Recipes' }, { value: 'custom', label: 'Custom / Quick' }]} />
      {mode === 'recipes' ? (
        <div className="list">
          {RECIPES.filter((r) => slot === 'other' || r.slot === slot || (slot.startsWith('snack') && r.slot.startsWith('snack')) || (slot.startsWith('meal') && r.slot.startsWith('meal'))).map((r) => (
            <Row key={r.id} onClick={() => add(r.name, r, 1, r.id)} chevron={false} trail={<IconPlus size={18} color="var(--blue)" />}>
              <div style={{ fontSize: 16 }}>{r.name}</div>
              <div className="sub num">
                {r.kcal} kcal · {r.protein}g protein
              </div>
            </Row>
          ))}
        </div>
      ) : (
        <>
          <div className="list">
            <div className="field">
              <label>Name</label>
              <input placeholder="e.g. Chipotle bowl" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} style={{ width: '60%' }} />
            </div>
            {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
              <div className="field" key={k}>
                <label>{k === 'kcal' ? 'Calories' : k[0].toUpperCase() + k.slice(1) + ' (g)'}</label>
                <input inputMode="decimal" placeholder="0" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
              </div>
            ))}
            <div className="field">
              <label>Servings</label>
              <input inputMode="decimal" value={f.servings} onChange={(e) => setF({ ...f, servings: e.target.value })} />
            </div>
          </div>
          {recent.length > 0 && (
            <Section title="Recent">
              <div className="list">
                {recent.map((e) => (
                  <Row key={e.id} chevron={false} onClick={() => add(e.name, { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat }, e.servings)} trail={<IconPlus size={18} color="var(--blue)" />}>
                    <div style={{ fontSize: 16 }}>{e.name}</div>
                    <div className="sub num">{Math.round(e.kcal * e.servings)} kcal · {Math.round(e.protein * e.servings)}g protein</div>
                  </Row>
                ))}
              </div>
            </Section>
          )}
          <Section title="Quick Add">
            <div className="list">
              {QUICK.map((q) => (
                <Row key={q.name} chevron={false} onClick={() => add(q.name, q.m)} trail={<IconPlus size={18} color="var(--blue)" />}>
                  <div style={{ fontSize: 16 }}>{q.name}</div>
                  <div className="sub num">{q.m.kcal} kcal · {q.m.protein}g protein</div>
                </Row>
              ))}
            </div>
          </Section>
        </>
      )}
    </Sheet>
  )
}

function WeekNav({ weekStart, setWeekStart }: { weekStart: string; setWeekStart: (s: string) => void }) {
  const cur = mondayOf(ymd())
  const label = weekStart === cur ? 'This Week' : weekStart === addDays(cur, 7) ? 'Next Week' : weekStart === addDays(cur, -7) ? 'Last Week' : `Week of ${fmtDate(weekStart)}`
  return (
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
      <button className="navbtn" onClick={() => setWeekStart(addDays(weekStart, -7))}>‹</button>
      <div style={{ textAlign: 'center' }}>
        <b>{label}</b>
        <div className="footnote">
          {fmtDate(weekStart)} – {fmtDate(addDays(weekStart, 6))}
        </div>
      </div>
      <button className="navbtn" onClick={() => setWeekStart(addDays(weekStart, 7))}>›</button>
    </div>
  )
}

/** Fiber, saturated fat and sodium against the heart-health goals. */
function HeartRow({ fiber, satFat, sodium, goals = HEART_GOALS }: { fiber: number; satFat: number; sodium: number; goals?: typeof HEART_GOALS }) {
  const ok = 'var(--nutri)'
  const warn = '#ff9500'
  return (
    <div className="row footnote num" style={{ gap: 14, padding: '0 4px 10px', flexWrap: 'wrap' }}>
      <span>
        Fiber <b style={{ color: fiber >= goals.fiber ? ok : warn }}>{fiber}g</b> / {goals.fiber}+
      </span>
      <span>
        Sat fat <b style={{ color: satFat <= goals.satFat ? ok : warn }}>{satFat}g</b> / ≤{goals.satFat}
      </span>
      <span>
        Sodium <b style={{ color: sodium <= goals.sodium ? ok : warn }}>{sodium.toLocaleString()}mg</b> / ≤{goals.sodium.toLocaleString()}
      </span>
    </div>
  )
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function runText(run: BatchRun): string {
  const n = run.days.length
  const span = `${SHORT_DAYS[run.days[0]]}–${SHORT_DAYS[run.days[n - 1]]}`
  const who =
    (run.slot === 'meal2' ? (n > 1 ? `${n} dinners` : 'dinner') : n > 1 ? `${n} lunches` : 'lunch') +
    (run.lunches ? ` + ${run.lunches > 1 ? `${run.lunches} lunches` : 'a lunch'} after` : '')
  return `${who} (${span}) · ${fmtQty(run.servings)}× your portion`
}

function slotNote(run: BatchRun | undefined, dayIdx: number): string {
  if (!run || run.days.length < 2) return ''
  const k = run.days.indexOf(dayIdx) + 1
  const n = run.days.length
  if (run.cookDay === dayIdx) return ` · Cook tonight, ${n} nights`
  return ` · From ${WEEKDAY_LONG[run.cookDay]}'s batch (${k} of ${n})`
}

function PlanWeek() {
  const [weekStart, setWeekStart] = useState(mondayOf(ymd()))
  const week = usePlannedWeek(weekStart)
  const [dayIdx, setDayIdx] = useState(isoWeekday(ymd()) - 1)
  const [swap, setSwap] = useState<Slot | null>(null)
  const isCustom = !!useLiveQuery(() => db.weeks.get(weekStart), [weekStart])
  const household = useHousehold()
  const day = week.days[dayIdx]
  const totals = dayPlanMacros(day)
  const heart = dayPlanHeart(day)
  const dateOf = (i: number) => addDays(weekStart, i)
  const cooks = batchRuns(week, household).filter((r) => r.cookDay === dayIdx && !r.fromDinner)

  const setSlot = async (slot: Slot, recipeId: string) => {
    const days = week.days.map((d) => ({ ...d }))
    days[dayIdx][slot] = recipeId
    await db.weeks.put({ weekStart, days })
    setSwap(null)
  }

  return (
    <>
      <WeekNav weekStart={weekStart} setWeekStart={setWeekStart} />
      <div className="card" style={{ padding: '8px 6px' }}>
        <div className="week-strip">
          {WEEKDAY_SHORT.map((w, i) => {
            const d = dateOf(i)
            return (
              <button key={w} className={`d${i === dayIdx ? ' sel' : d === ymd() ? ' today' : ''}`} onClick={() => setDayIdx(i)}>
                {w[0]}
                <div className="n num">{Number(d.slice(8))}</div>
              </button>
            )
          })}
        </div>
      </div>
      <div className="section-title">
        <h2>{WEEKDAY_LONG[dayIdx]}</h2>
        <span className="footnote num">
          {totals.kcal.toLocaleString()} kcal · {totals.protein}g protein
        </span>
      </div>
      <HeartRow fiber={heart.fiber} satFat={heart.satFat} sodium={heart.sodium} />
      {cooks.length > 0 && (
        <div className="card" style={{ borderLeft: '4px solid var(--nutri)' }}>
          <div className="eyebrow" style={{ color: 'var(--nutri)' }}>Cook night</div>
          {cooks.map((c) => (
            <Link key={c.recipeId + c.slot} to={`/recipe/${c.recipeId}`} style={{ display: 'block', color: 'inherit', marginTop: 6 }}>
              <b>{RECIPE_BY_ID[c.recipeId].name}</b>
              <div className="footnote">{runText(c)}</div>
            </Link>
          ))}
          <p className="footnote" style={{ marginTop: 8 }}>Portion everything into containers tonight so each meal is grab-and-go and nothing gets overeaten early.</p>
        </div>
      )}
      <div className="list">
        {SLOTS.map((slot) => {
          const r = RECIPE_BY_ID[day[slot]]
          return (
            <div key={slot} className="meal-slot">
              <Link to={`/recipe/${r.id}`} style={{ color: 'inherit', flex: 1, minWidth: 0 }}>
                <div className="slot">
                  {SLOT_LABEL[slot]}
                  {slotNote(runAt(week, household, dayIdx, slot), dayIdx)}
                </div>
                <div className="name">{r.name}</div>
                <div className="mac num">
                  {r.kcal} kcal · {r.protein}P · {r.carbs}C · {r.fat}F
                </div>
              </Link>
              <button className="btn small secondary" onClick={() => setSwap(slot)}>
                Swap
              </button>
            </div>
          )
        })}
      </div>
      <p className="footnote" style={{ padding: '8px 4px' }}>
        {isCustom ? 'This week has custom swaps. ' : 'This week uses the base 7-day rotation. '}
        One main cook on Sunday (a dinner batch for both of you and a lunch batch for you), plus a small Thursday cook after a top-up shop. To swap a batch, swap every day it covers. Swaps only change this week.
      </p>
      {isCustom && (
        <button className="btn secondary" onClick={() => db.weeks.delete(weekStart)}>
          Reset Week to Base Rotation
        </button>
      )}
      <Link to={`/eat?tab=grocery`} className="btn" style={{ marginTop: 8, background: 'var(--nutri)' }}>
        Grocery List for This Week
      </Link>
      {swap && (
        <Sheet title={`Swap ${SLOT_LABEL[swap]}`} onClose={() => setSwap(null)}>
          <div className="list">
            {RECIPES.filter((r) => (swap.startsWith('meal') ? r.slot.startsWith('meal') : r.slot.startsWith('snack'))).map((r) => (
              <Row key={r.id} chevron={false} onClick={() => setSlot(swap, r.id)} trail={r.id === day[swap] ? <IconCheck color="var(--blue)" /> : null}>
                <div style={{ fontSize: 16 }}>{r.name}</div>
                <div className="sub num">
                  {r.kcal} kcal · {r.protein}g protein · {r.minutes} min
                </div>
              </Row>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

function Grocery() {
  const [weekStart, setWeekStart] = useState(mondayOf(ymd()))
  const [range, setRange] = useState<'week' | 'half1' | 'half2'>('week')
  const week = usePlannedWeek(weekStart)
  const household = useHousehold()
  const idx = range === 'week' ? [0, 1, 2, 3, 4, 5, 6] : range === 'half1' ? [0, 1, 2] : [3, 4, 5, 6]
  const lines = groceryFor(week, idx, household)
  const totals = groceryTotals(lines)
  const keyOf = (k: string) => `${k}|${range}`
  const checks = useLiveQuery(() => db.grocery.where('key').startsWith(weekStart).toArray(), [weekStart]) ?? []
  const checked = new Set(checks.filter((c) => c.checked).map((c) => c.key))
  const toggle = (k: string) => db.grocery.put({ key: k, checked: !checked.has(k) })
  const remaining = lines.filter((l) => !checked.has(keyOf(l.key))).length
  const [hideDone, setHideDone] = useState(false)
  const [editing, setEditing] = useState(false)
  const budget = household.budget
  const over = range === 'week' && totals.week > budget

  const group = (title: string, items: GroceryLine[], footnote?: string) => {
    const shown = items.filter((l) => !(hideDone && checked.has(keyOf(l.key))))
    if (!shown.length) return null
    return (
      <>
        <div className="section-title" style={{ marginTop: 22 }}>
          <h2 style={{ fontSize: 20 }}>{title}</h2>
        </div>
        {footnote && <p className="footnote" style={{ padding: '0 4px 4px' }}>{footnote}</p>}
        {AISLE_ORDER.map((aisle) => {
          const rows = shown.filter((l) => l.aisle === aisle)
          if (!rows.length) return null
          return (
            <div key={aisle}>
              <div className="eyebrow" style={{ margin: '14px 4px 6px' }}>{aisle}</div>
              <div className="list">
                {rows.map((l) => {
                  const on = checked.has(keyOf(l.key))
                  return (
                    <button key={l.key} className={`g-item${on ? ' checked' : ''}`} onClick={() => toggle(keyOf(l.key))}>
                      <div className={`circle${on ? ' on' : ''}`}>{on && <IconCheck size={14} />}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="g-name">{l.item}</div>
                        <div className="footnote">
                          Plan uses {fmtUse(l)}
                          {l.notes.length > 0 ? ` · ${l.notes.join(' · ')}` : ''}
                        </div>
                        {l.freeze && <div className="footnote" style={{ color: 'var(--blue)' }}>❄︎ {l.freeze}</div>}
                      </div>
                      <div className="g-qty num">
                        <b style={{ color: 'var(--text)' }}>{l.buy ?? `${fmtQty(l.qty)} ${l.unit}`}</b>
                        {l.shelfPrice != null && (
                          <small>{l.keeps && l.cost! < l.shelfPrice - 0.01 ? `${money(l.shelfPrice)} · ${money(l.cost!)} this wk` : money(l.shelfPrice)}</small>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </>
    )
  }

  return (
    <>
      <WeekNav weekStart={weekStart} setWeekStart={setWeekStart} />
      <Segmented value={range} onChange={setRange} options={[{ value: 'week', label: 'Full Week' }, { value: 'half1', label: 'Mon–Wed' }, { value: 'half2', label: 'Thu–Sun' }]} />

      <div className="card num">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div>
            <div className="footnote" style={{ fontWeight: 600, color: 'var(--nutri)' }}>Estimated {range === 'week' ? 'weekly' : ''} cost</div>
            <div className="mid">{money(totals.week)}</div>
          </div>
          {range === 'week' && (
            <div style={{ textAlign: 'right' }}>
              <div className="footnote">Budget</div>
              <div style={{ fontSize: 17, fontWeight: 600, color: over ? 'var(--red, #ff3b30)' : 'var(--text)' }}>
                {over ? `${money(totals.week - budget)} over` : `${money(budget - totals.week)} left`}
              </div>
            </div>
          )}
        </div>
        {range === 'week' && <Bar value={totals.week / budget} color={over ? '#ff3b30' : 'var(--nutri)'} />}
        <p className="footnote" style={{ marginTop: 8 }}>
          Fresh items {money(totals.fresh)} + staples used {money(totals.stocked)}. If the pantry were empty, today's receipt would be about {money(totals.fullTrip)}.
        </p>
        <button className="row navbtn" style={{ padding: 0, marginTop: 6, fontSize: 15, gap: 4 }} onClick={() => setEditing(true)}>
          {household.partner
            ? `Feeds you + your fiancée (${portionLabel(household.portion)} portions at dinner${household.partnerLunches ? ' and lunch' : ''}${household.partnerSnacks ? ', snacks too' : ''})`
            : 'Feeds just you'}{' '}
          · Change
        </button>
      </div>

      <div className="row" style={{ justifyContent: 'space-between', padding: '0 4px' }}>
        <span className="footnote num">
          {remaining} of {lines.length} items left
        </span>
        <button className="navbtn" style={{ fontSize: 15 }} onClick={() => setHideDone(!hideDone)}>
          {hideDone ? 'Show checked' : 'Hide checked'}
        </button>
      </div>

      {group('Buy This Week', lines.filter((l) => !l.keeps))}
      {group('Staples', lines.filter((l) => l.keeps), 'These keep for weeks (pantry, freezer, eggs). Check what you have and only buy what ran out. The week is charged just for what it uses.')}

      {checks.some((c) => c.checked) && (
        <button className="btn secondary" style={{ marginTop: 16 }} onClick={() => db.grocery.bulkDelete(checks.map((c) => c.key))}>
          Uncheck All
        </button>
      )}
      <p className="footnote" style={{ padding: '12px 4px' }}>
        Built from this week's plan, including your swaps, rounded up to the packages stores actually sell. Prices are estimates for Kroger/Walmart in the Nashville area, store brand. Rice, oats and pasta are listed dry. Look for "certified gluten-free" on oats, pasta, sauces and protein powder, and "no salt added" on beans and marinara.
      </p>
      {editing && <HouseholdSheet onClose={() => setEditing(false)} />}
    </>
  )
}

const PORTIONS: { value: string; label: string }[] = [
  { value: '0.33', label: '⅓' },
  { value: '0.5', label: '½' },
  { value: '0.65', label: '⅔' },
  { value: '1', label: 'Same' },
]
const portionLabel = (p: number) => (p >= 1 ? 'same-size' : `${PORTIONS.find((x) => Math.abs(+x.value - p) < 0.02)?.label ?? `${Math.round(p * 100)}%`}-size`)

function HouseholdSheet({ onClose }: { onClose: () => void }) {
  const h = useHousehold()
  const [budget, setBudget] = useState(String(h.budget))
  const save = (patch: Partial<Household> & { portionSet?: boolean }) => saveSettings({ household: { ...h, portionSet: h.portion !== DEFAULT_HOUSEHOLD.portion, ...patch } })
  return (
    <Sheet title="Household" onClose={onClose} action={<button className="navbtn bold" onClick={async () => { await save({ budget: Number(budget) || h.budget }); onClose() }}>Done</button>}>
      <div className="list">
        <div className="field">
          <label>Fiancée eats from the plan</label>
          <input type="checkbox" checked={h.partner} onChange={(e) => save({ partner: e.target.checked })} style={{ width: 24, height: 24 }} />
        </div>
        <div className="field">
          <label>Her weekday lunches too</label>
          <input type="checkbox" disabled={!h.partner} checked={h.partnerLunches} onChange={(e) => save({ partnerLunches: e.target.checked })} style={{ width: 24, height: 24 }} />
        </div>
        <div className="field">
          <label>Her snacks too</label>
          <input type="checkbox" disabled={!h.partner} checked={h.partnerSnacks} onChange={(e) => save({ partnerSnacks: e.target.checked })} style={{ width: 24, height: 24 }} />
        </div>
        <div className="field">
          <label>Weekly budget ($)</label>
          <input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} onBlur={() => save({ budget: Number(budget) || h.budget })} />
        </div>
      </div>
      {h.partner && (
        <Section title="Her portion vs yours">
          <Segmented value={PORTIONS.find((x) => Math.abs(+x.value - h.portion) < 0.02)?.value ?? '0.65'} onChange={(v) => save({ portion: Number(v), portionSet: true })} options={PORTIONS} />
        </Section>
      )}
      <p className="footnote" style={{ padding: '8px 4px' }}>
        Recipes and macros stay sized for you. Her portion scales the grocery list and the batch amounts on each recipe. Open a recipe and tap "Cook batch" or "Cook for both" to see the amounts for two. She has the weekend breakfasts with you; weekday lunches are yours unless you turn them on.
      </p>
    </Sheet>
  )
}

function RecipeList() {
  const [filter, setFilter] = useState<'all' | 'meals' | 'snacks'>('all')
  const list = RECIPES.filter((r) => filter === 'all' || (filter === 'meals' ? r.slot.startsWith('meal') : r.slot.startsWith('snack')))
  return (
    <>
      <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'meals', label: 'Meals' }, { value: 'snacks', label: 'Snacks' }]} />
      <div className="list">
        {list.map((r) => (
          <Row key={r.id} to={`/recipe/${r.id}`} trail={<span className="num">{r.kcal}</span>}>
            <div style={{ fontSize: 16 }}>{r.name}</div>
            <div className="sub num">
              {r.protein}g protein · {r.minutes} min{r.tags?.includes('meal-prep') ? ' · meal-prep friendly' : ''}
            </div>
          </Row>
        ))}
      </div>
    </>
  )
}

export function RecipeDetail() {
  const { id } = useParams()
  const r = RECIPE_BY_ID[id ?? '']
  const household = useHousehold()
  const week = usePlannedWeek(mondayOf(ymd()))
  const [mode, setMode] = useState<'mine' | 'batch'>('mine')
  const [toast, show] = useToast()
  const [have, setHave] = useState<Set<number>>(new Set())
  if (!r) return <NavBar title="Not found" />
  const batch = batchServings(r.id, household, week)
  const run = batchRuns(week, household).find((x) => x.recipeId === r.id && !x.fromDinner)
  const servings = mode === 'batch' ? batch : 1
  return (
    <>
      <NavBar title="" />
      <div className="page">
        <div className="wo-head">
          <div className="eyebrow" style={{ color: 'var(--nutri)' }}>{SLOT_LABEL[r.slot]} · Gluten-free</div>
          <h1>{r.name}</h1>
          <div className="wo-meta">
            <span>
              <IconClock size={14} /> <b>{r.minutes}</b> min
            </span>
          </div>
        </div>
        <div className="card num" style={{ marginTop: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            {[
              ['Calories', r.kcal, '', 'var(--nutri)'],
              ['Protein', r.protein, 'g', 'var(--protein)'],
              ['Carbs', r.carbs, 'g', 'var(--carbs)'],
              ['Fat', r.fat, 'g', 'var(--fat)'],
            ].map(([l, v, u, c]) => (
              <div key={l as string}>
                <div className="footnote" style={{ color: c as string, fontWeight: 600 }}>{l}</div>
                <div className="mid">
                  {Math.round(v as number)}
                  <small>{u}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
        {r.fiber != null && (
          <div style={{ marginTop: 8 }}>
            <p className="footnote num" style={{ padding: '0 4px' }}>
              Fiber {r.fiber}g · Sat fat {Math.round(r.satFat ?? 0)}g · Sodium {(r.sodium ?? 0).toLocaleString()}mg
            </p>
          </div>
        )}
        <div className="section-title">
          <h2>Ingredients</h2>
        </div>
        {batch > 1 && (
          <>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'mine', label: 'Your portion' },
                { value: 'batch', label: run && run.days.length > 1 ? 'Cook batch' : 'Cook for both' },
              ]}
            />
            {mode === 'batch' && (
              <p className="footnote" style={{ padding: '0 4px 8px' }}>
                {run
                  ? `This week's batch: ${runText(run)}.`
                  : `Dinner for both of you: ${fmtQty(batch)}× your portion.`}{' '}
                {household.partner && `Her portion is set to ${portionLabel(household.portion)}. `}Macros above stay per your portion.
              </p>
            )}
          </>
        )}
        <div className="list">
          {r.ingredients.map((ing, k) => {
            const on = have.has(k)
            return (
              <button
                key={k}
                className={`g-item${on ? ' checked' : ''}`}
                onClick={() => {
                  const n = new Set(have)
                  if (on) n.delete(k)
                  else n.add(k)
                  setHave(n)
                }}
              >
                <div className={`circle${on ? ' on' : ''}`}>{on && <IconCheck size={14} />}</div>
                <div style={{ flex: 1 }}>
                  <div className="g-name">{ing.item}</div>
                  {ing.note && <div className="footnote">{ing.note}</div>}
                </div>
                <div className="g-qty num">{fmtUse({ qty: ing.qty * servings, unit: ing.unit })}</div>
              </button>
            )
          })}
        </div>
        <Section title="Steps">
          <ol className="steps-list list">
            {r.steps.map((s, k) => (
              <li key={k}>{s}</li>
            ))}
          </ol>
        </Section>
        <button
          className="btn"
          style={{ marginTop: 20, background: 'var(--nutri)' }}
          onClick={async () => {
            await logRecipe(ymd(), r.slot, r)
            show('Logged to today')
          }}
        >
          Log to Today
        </button>
        <p className="footnote" style={{ padding: '12px 4px' }}>Macros are estimates for your portion, calculated from standard nutrition data for each ingredient. Fiber, saturated fat and sodium leave out salt you add. Daily goals (35g+ fiber, ≤20g saturated fat, ≤2,000mg sodium) follow your December bloodwork and blood pressure.</p>
      </div>
      {toast}
    </>
  )
}
