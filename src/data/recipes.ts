import type { Ingredient, Recipe, Slot } from '../types'
import { FOOD, type FoodKey } from './foods'

// The plan is built around one grocery run for two people:
// - Batch recipes (tag 'batch') are cooked on two nights a week and eaten over
//   several days: dinners for Nick and his fiancée, lunches for Nick.
// - Every recipe draws from the same short list of foods (see foods.ts), so
//   packages get used up instead of half-used.
// Quantities are Nick's portion. Macros are calculated from foods.ts.

const i = (food: FoodKey, qty: number, note?: string): Ingredient => {
  const f = FOOD[food]
  return { food, item: f.name, qty, unit: f.unit, aisle: f.aisle, note }
}

function r(
  id: string,
  name: string,
  slot: Slot,
  minutes: number,
  ingredients: Ingredient[],
  steps: string[],
  tags: string[] = [],
): Recipe {
  const m = [0, 0, 0, 0]
  for (const ing of ingredients) {
    const per = FOOD[ing.food!].per
    for (let k = 0; k < 4; k++) m[k] += per[k] * ing.qty
  }
  const [kcal, protein, carbs, fat] = m.map(Math.round)
  return { id, name, slot, kcal, protein, carbs, fat, minutes, ingredients, steps, tags }
}

// Batch recipes are cooked once and eaten over several days. The plan shows
// how many portions each cook makes; the recipe's "Cook batch" view lists the
// amounts. Steps say "the batch" instead of fixed amounts for that reason.
const BATCH_DINNER = 'One cook covers 3 dinners for both of you. Use the "Cook batch" amounts above.'
const BATCH_LUNCH = 'One cook covers your lunches until the next cook night. Use the "Cook batch" amounts above.'
const STORE = 'Portion into containers right away: dinners in 2 big containers (one per night after tonight), lunches in single containers. Fridge 4 days max.'

export const RECIPES: Recipe[] = [
  // ================= Batch dinners for two (3 nights) =================
  r('turkey-meatballs-gf-pasta', 'Turkey Meatballs & GF Pasta', 'meal2', 35,
    [
      i('turkey', 6.5),
      i('pasta', 2.4, 'dry'),
      i('marinara', 0.55),
      i('spinach', 1.2),
      i('parmesan', 1.5),
      i('eggs', 0.2, 'binder'),
      i('italianSeasoning', 0.75),
      i('garlic', 0.5),
      i('oliveOil', 0.35),
    ],
    [
      BATCH_DINNER,
      'Heat oven to 400°F. Mix turkey, eggs, Italian seasoning, garlic, half the parmesan and a pinch of salt. Roll into golf-ball meatballs (about 28 from 2 lb).',
      'Bake on an oiled sheet pan 16–18 min until 165°F.',
      'Boil the whole box of pasta. GF pasta goes soft fast, so taste a minute early. Toss with a little oil so it doesn\'t clump in the fridge.',
      'Warm the jar of marinara, wilt in the spinach, add meatballs.',
      STORE,
      'Serve over pasta with the rest of the parmesan. Your plate: about 9 meatballs; hers about 6.',
    ], ['batch']),

  r('korean-beef-bowl', 'Korean Beef & Broccoli Rice Bowl', 'meal2', 25,
    [
      i('beef', 6.5),
      i('rice', 0.45, 'dry'),
      i('broccoli', 1.25),
      i('tamari', 1),
      i('honey', 0.75),
      i('sesameOil', 1),
      i('garlic', 0.75),
      i('ginger', 0.4),
      i('greenOnion', 1),
    ],
    [
      BATCH_DINNER,
      'Start a pot of rice.',
      'Brown the beef in a big skillet over medium-high, 8 min. Drain any fat.',
      'Stir in garlic, ginger, tamari and honey; simmer 2 min until glossy.',
      'Microwave the broccoli in its bag, or steam it, 5–6 min.',
      STORE,
      'Serve beef and broccoli over rice; finish with sesame oil and sliced green onion.',
    ], ['batch', 'meal-prep']),

  // ================= Batch lunches for Nick =================
  r('chicken-fajita-bowl', 'Sheet-Pan Chicken Fajita Bowl', 'meal1', 30,
    [
      i('chicken', 8),
      i('rice', 0.65, 'dry'),
      i('blackBeans', 0.5),
      i('pepper', 1),
      i('onion', 0.67),
      i('avocado', 0.33),
      i('salsa', 0.25),
      i('tacoSeasoning', 1),
      i('oliveOil', 0.5),
    ],
    [
      BATCH_LUNCH,
      'Start a pot of rice (or cook it with tonight\'s dinner rice).',
      'Heat oven to 425°F. Slice chicken, peppers and onions into strips; toss with oil and taco seasoning on a sheet pan.',
      'Roast 20–22 min, stirring once, until chicken is 165°F and peppers char at the edges.',
      'Rinse and warm the can of black beans.',
      'Split rice, beans, chicken and veg evenly into one container per lunch, with salsa on top.',
      'Pack the avocado whole and slice it at lunch so it doesn\'t brown.',
    ], ['batch', 'meal-prep']),

  r('bbq-chicken-potatoes', 'BBQ Chicken Loaded Potatoes', 'meal1', 45,
    [
      i('chicken', 8),
      i('russet', 480, '1 large'),
      i('broccoli', 1),
      i('bbq', 2),
      i('greekYogurt', 0.25, 'sour-cream swap'),
      i('cheddar', 0.125),
      i('greenOnion', 1),
      i('oliveOil', 0.5),
    ],
    [
      BATCH_LUNCH,
      'Pierce the potatoes. Microwave 10–12 min (or bake at 425°F for 45 min).',
      'Season chicken with salt, pepper and a little oil. Bake at 425°F for 20–22 min to 165°F, then shred and toss with BBQ sauce.',
      'Steam the broccoli.',
      'Pack one container per lunch: a split potato, BBQ chicken and broccoli. Keep yogurt, cheddar and green onion to add after reheating.',
    ], ['batch', 'meal-prep']),

  // ================= Single dinners (just tonight, for both) =================
  r('sirloin-sweet-potato', 'Sirloin, Sweet Potato & Spinach Salad', 'meal2', 50,
    [
      i('sirloin', 9.5),
      i('sweetPotato', 1),
      i('spinach', 1.5),
      i('avocado', 0.3),
      i('oliveOil', 0.75),
      i('lemon', 0.25),
      i('honey', 0.5),
    ],
    [
      'If you shopped Sunday, the steaks went in the freezer. Move them to the fridge Friday night.',
      'Bake sweet potatoes at 425°F for 45 min (or microwave 8–10 min).',
      'Pat steaks dry and salt well. Sear in a very hot pan 3–4 min per side for medium-rare (130°F). Rest 5 min, slice against the grain.',
      'Toss spinach and sliced avocado with olive oil, lemon, salt and pepper.',
      'Split sweet potato and drizzle with honey.',
    ]),

  // ================= Alternates (swap in for variety) =================
  r('lemon-salmon-potatoes', 'Lemon Salmon, Potatoes & Green Beans', 'meal2', 35,
    [
      i('salmon', 8, 'two 4 oz fillets'),
      i('russet', 290),
      i('greenBeans', 1.5),
      i('oliveOil', 1),
      i('lemon', 0.5),
      i('garlic', 0.5),
    ],
    [
      'Thaw salmon in the fridge overnight (or in cold water 30 min).',
      'Heat oven to 425°F. Cube potatoes, toss with half the oil, salt and pepper. Roast 20 min.',
      'Add salmon and green beans (tossed in the rest of the oil and garlic) to the pan.',
      'Roast 12–14 min more until salmon flakes. Finish with lemon juice.',
    ]),

  r('beef-taco-bowl', 'Beef Taco Bowl', 'meal2', 25,
    [
      i('beef', 6.5),
      i('rice', 0.45, 'dry'),
      i('blackBeans', 0.33),
      i('romaine', 1.5),
      i('salsa', 0.25),
      i('avocado', 0.25),
      i('cheddar', 0.1),
      i('greekYogurt', 0.125, 'sour-cream swap'),
      i('tacoSeasoning', 1),
    ],
    [
      BATCH_DINNER,
      'Start a pot of rice.',
      'Brown the beef in a big skillet, 8 min. Stir in taco seasoning and ½ cup water; simmer 3 min.',
      'Warm the black beans. Chop the romaine fresh each night so it stays crisp.',
      STORE,
      'Build bowls: rice, lettuce, beans, beef, salsa, cheddar, a spoon of Greek yogurt and avocado.',
    ], ['batch', 'meal-prep']),

  r('chicken-fried-rice', 'Chicken Fried Rice', 'meal2', 25,
    [
      i('chicken', 6.5, 'diced ½-inch'),
      i('rice', 0.45, 'dry; day-old is best'),
      i('eggs', 1.25),
      i('broccoli', 1),
      i('pepper', 0.4),
      i('greenOnion', 1),
      i('tamari', 1.25),
      i('sesameOil', 1),
      i('oliveOil', 0.5),
    ],
    [
      BATCH_DINNER,
      'Use cold leftover rice if you have it, or cook it early and spread it on a tray to cool.',
      'Heat oil in your biggest skillet over high. Cook diced chicken 5–6 min until 165°F; set aside.',
      'Scramble the eggs, then add diced pepper and broccoli for 3 min.',
      'Add rice, press flat and let it crisp 2 min, then toss.',
      'Return chicken, add tamari and sesame oil, finish with green onion.',
      STORE,
    ], ['batch']),

  // ================= Weekend breakfasts (Meal 1) =================
  r('gf-protein-pancakes', 'GF Protein Pancakes', 'meal1', 20,
    [
      i('oats', 0.75),
      i('eggs', 2),
      i('whey', 1),
      i('milk', 0.25),
      i('bakingPowder', 1),
      i('banana', 1, 'half in batter, half on top'),
      i('berries', 0.75),
      i('peanutButter', 1),
      i('honey', 0.5),
    ],
    [
      'Blend oats into flour, then blend in eggs, whey, milk, half the banana and baking powder.',
      'Rest batter 3 min. Cook ¼-cup pancakes on a greased skillet over medium, 2 min per side.',
      'Warm berries in the microwave 1 min. Top pancakes with berries, banana, a swirl of peanut butter and honey.',
    ]),

  r('veggie-scramble-potatoes', 'Veggie Scramble & Breakfast Potatoes', 'meal1', 25,
    [
      i('eggs', 4),
      i('cottage', 0.5, 'whisked in for fluffy eggs'),
      i('russet', 300),
      i('onion', 0.25),
      i('spinach', 1),
      i('cheddar', 0.1),
      i('oliveOil', 0.5),
      i('salsa', 0.1),
    ],
    [
      'Dice potatoes; microwave 4 min, then crisp in a skillet with oil and diced onion, 8–10 min.',
      'Whisk eggs with cottage cheese, salt and pepper.',
      'Scramble over low heat; fold in spinach and cheddar at the end.',
      'Serve with salsa.',
    ]),

  // ================= Snacks (Nick) =================
  r('yogurt-berry-bowl', 'Greek Yogurt Berry Bowl', 'snack1', 3,
    [i('greekYogurt', 1), i('berries', 0.5, 'thawed'), i('oats', 0.5), i('honey', 1)],
    ['Spoon yogurt into a bowl. Top with berries (thaw overnight in the fridge), oats and honey.']),

  r('cottage-berry-ricecakes', 'Cottage Cheese, Berries & Rice Cakes', 'snack1', 2,
    [i('cottage', 1), i('berries', 0.5, 'thawed'), i('riceCakes', 2), i('banana', 1), i('honey', 0.5)],
    ['Top cottage cheese with berries and a drizzle of honey. Rice cakes and a banana on the side.']),

  r('pb-banana-shake', 'PB Banana Protein Shake', 'snack2', 3,
    [i('whey', 1), i('milk', 1), i('banana', 1), i('peanutButter', 1)],
    ['Blend everything with a handful of ice until smooth.']),

  r('berry-yogurt-shake', 'Berry Yogurt Protein Shake', 'snack2', 3,
    [i('whey', 1), i('milk', 1), i('berries', 1), i('greekYogurt', 0.5), i('peanutButter', 0.5)],
    ['Blend everything with a splash of water until smooth.']),
]

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((x) => [x.id, x]))

// Retired recipes that may still sit in a saved week plan. Each points at its
// replacement so old plans and grocery lists pick up the new recipe.
const RETIRED: Record<string, string> = {
  'shrimp-fried-rice': 'chicken-fried-rice', // Nick doesn't eat shrimp
  // 2026-11-30: plan rebuilt for two people on one budget
  'chicken-burrito-bowl': 'chicken-fajita-bowl',
  'mediterranean-chicken-bowl': 'chicken-fajita-bowl',
  'salmon-potatoes-asparagus': 'lemon-salmon-potatoes',
  'salmon-quinoa-veg': 'lemon-salmon-potatoes',
  'chicken-baked-potato': 'bbq-chicken-potatoes',
  'chicken-thighs-potatoes-corn': 'bbq-chicken-potatoes',
  'turkey-burger-fries': 'turkey-meatballs-gf-pasta',
  'sirloin-potato-broccoli': 'sirloin-sweet-potato',
  'eggs-turkey-bacon-potatoes': 'veggie-scramble-potatoes',
  'yogurt-granola-bowl': 'yogurt-berry-bowl',
  'yogurt-oats-chia': 'yogurt-berry-bowl',
  'yogurt-berries-almonds': 'yogurt-berry-bowl',
  'cottage-pineapple-ricecakes': 'cottage-berry-ricecakes',
  'cottage-blueberry-walnut': 'cottage-berry-ricecakes',
  'cottage-pineapple-almonds': 'cottage-berry-ricecakes',
  'shake-apple': 'cottage-berry-ricecakes',
  'pb-banana-shake-2': 'pb-banana-shake',
  'banana-ricecake-shake': 'pb-banana-shake',
  'shake-banana-cottage': 'pb-banana-shake',
  'yogurt-banana-pb': 'pb-banana-shake',
  'berry-almond-shake': 'berry-yogurt-shake',
  'yogurt-berries-walnuts': 'berry-yogurt-shake',
}
for (const [oldId, newId] of Object.entries(RETIRED)) RECIPE_BY_ID[oldId] = RECIPE_BY_ID[newId]

/**
 * The 7-day rotation, Monday first. Two cook nights a week, each making two batches:
 * - Sunday: a dinner batch for both of you (Sun, Mon, Tue) and Nick's lunches (Mon–Wed).
 * - Wednesday: a dinner batch (Wed, Thu, Fri) and Nick's lunches (Thu, Fri).
 * Saturday is steak night; weekend Meal 1 is a cooked breakfast for both.
 */
export const BASE_WEEK: Record<Slot, string>[] = [
  { meal1: 'chicken-fajita-bowl', snack1: 'yogurt-berry-bowl', meal2: 'turkey-meatballs-gf-pasta', snack2: 'pb-banana-shake' },
  { meal1: 'chicken-fajita-bowl', snack1: 'cottage-berry-ricecakes', meal2: 'turkey-meatballs-gf-pasta', snack2: 'berry-yogurt-shake' },
  { meal1: 'chicken-fajita-bowl', snack1: 'yogurt-berry-bowl', meal2: 'korean-beef-bowl', snack2: 'pb-banana-shake' },
  { meal1: 'bbq-chicken-potatoes', snack1: 'cottage-berry-ricecakes', meal2: 'korean-beef-bowl', snack2: 'berry-yogurt-shake' },
  { meal1: 'bbq-chicken-potatoes', snack1: 'yogurt-berry-bowl', meal2: 'korean-beef-bowl', snack2: 'pb-banana-shake' },
  { meal1: 'gf-protein-pancakes', snack1: 'cottage-berry-ricecakes', meal2: 'sirloin-sweet-potato', snack2: 'berry-yogurt-shake' },
  { meal1: 'veggie-scramble-potatoes', snack1: 'yogurt-berry-bowl', meal2: 'turkey-meatballs-gf-pasta', snack2: 'pb-banana-shake' },
]

export const SLOT_LABEL: Record<Slot, string> = {
  meal1: 'Meal 1',
  snack1: 'Snack 1',
  meal2: 'Meal 2',
  snack2: 'Snack 2',
}
export const SLOTS: Slot[] = ['meal1', 'snack1', 'meal2', 'snack2']
