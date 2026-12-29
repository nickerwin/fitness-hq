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
  const h = [0, 0, 0]
  for (const ing of ingredients) {
    const x = FOOD[ing.food!].heart
    if (x) for (let k = 0; k < 3; k++) h[k] += x[k] * ing.qty
  }
  const [fiber, satFat, sodium] = [Math.round(h[0]), Math.round(h[1] * 10) / 10, Math.round(h[2] / 10) * 10]
  return { id, name, slot, kcal, protein, carbs, fat, minutes, ingredients, steps, tags, fiber, satFat, sodium }
}

// Batch recipes are cooked once and eaten over several days. The plan shows
// how many portions each cook makes; the recipe's "Cook batch" view lists the
// amounts. Steps say "the batch" instead of fixed amounts for that reason.
const BATCH_DINNER = 'One cook covers several dinners for both of you (the plan shows how many). Use the "Cook batch" amounts above.'
const BATCH_LUNCH = 'One cook covers your lunches until the next cook night. Use the "Cook batch" amounts above.'
const STORE = 'Portion into containers right away: one container per dinner night after tonight, lunches in single containers. Eat within 4 days; freeze any container you won\'t reach by then.'

export const RECIPES: Recipe[] = [
  // ================= Batch dinners for two (3 nights) =================
  r('turkey-meatballs-gf-pasta', 'Turkey Meatballs & Red Lentil Pasta', 'meal2', 35,
    [
      i('turkey', 6),
      i('pasta', 3, 'dry'),
      i('marinara', 0.5),
      i('spinach', 1.4),
      i('parmesan', 1),
      i('eggs', 0.2, 'binder'),
      i('italianSeasoning', 0.75),
      i('garlic', 0.5),
      i('oliveOil', 0.35),
    ],
    [
      BATCH_DINNER,
      'Heat oven to 400°F. Mix turkey, eggs, Italian seasoning, garlic and half the parmesan (no extra salt; the parmesan covers it). Roll into golf-ball meatballs (about 28 from 2 lb).',
      'Bake on an oiled sheet pan 16–18 min until 165°F.',
      'Boil both boxes of red lentil pasta in lightly salted water. It goes soft fast, so taste a minute early. Toss with a little oil so it doesn\'t clump in the fridge.',
      'Warm the jar of marinara, wilt in the spinach, add meatballs.',
      STORE,
      'Serve over pasta with the rest of the parmesan. Your plate: about 9 meatballs; hers about 6.',
    ], ['batch']),

  r('korean-chicken-bowl', 'Korean Chicken & Broccoli Rice Bowl', 'meal2', 25,
    [
      i('chicken', 6, 'diced ½-inch'),
      i('rice', 0.5, 'dry'),
      i('broccoli', 1.5),
      i('tamari', 0.75),
      i('honey', 0.75),
      i('sesameOil', 1),
      i('garlic', 0.75),
      i('ginger', 0.4),
      i('greenOnion', 1),
      i('oliveOil', 0.25),
    ],
    [
      BATCH_DINNER,
      'Start a pot of brown rice (it takes about 40 min, so start it first).',
      'Sear the diced chicken in a little oil in a big skillet over medium-high, 7–8 min, until 165°F.',
      'Stir in garlic, ginger, tamari and honey; simmer 2 min until glossy.',
      'Microwave the broccoli in its bag, or steam it, 5–6 min.',
      STORE,
      'Serve chicken and broccoli over rice; finish with sesame oil and sliced green onion.',
    ], ['batch', 'meal-prep']),

  // ================= Batch lunches for Nick =================
  r('chicken-fajita-bowl', 'Sheet-Pan Chicken Fajita Bowl', 'meal1', 30,
    [
      i('chicken', 8),
      i('rice', 0.55, 'dry'),
      i('blackBeans', 0.75),
      i('pepper', 0.75),
      i('onion', 0.5),
      i('avocado', 0.33),
      i('salsa', 0.25),
      i('chiliPowder', 2),
      i('cumin', 1),
      i('oliveOil', 0.5),
    ],
    [
      BATCH_LUNCH,
      'Start a pot of brown rice (or cook it with tonight\'s dinner rice).',
      'Heat oven to 425°F. Slice chicken, peppers and onions into strips; toss with oil, chili powder, cumin and a squeeze of lime or pinch of salt on a sheet pan.',
      'Roast 20–22 min, stirring once, until chicken is 165°F and peppers char at the edges.',
      'Rinse and warm the black beans.',
      'Split rice, beans, chicken and veg evenly into one container per lunch, with salsa on top.',
      'Pack the avocado whole and slice it at lunch so it doesn\'t brown.',
    ], ['batch', 'meal-prep']),

  r('bbq-chicken-potatoes', 'BBQ Chicken Loaded Potatoes', 'meal1', 45,
    [
      i('chicken', 8),
      i('russet', 550, '1 large'),
      i('broccoli', 1.5),
      i('bbq', 1.5),
      i('greekYogurt', 0.33, 'sour-cream swap'),
      i('greenOnion', 1),
      i('oliveOil', 0.5),
    ],
    [
      BATCH_LUNCH,
      'Pierce the potatoes. Microwave 10–12 min (or bake at 425°F for 45 min).',
      'Season chicken with salt, pepper and a little oil. Bake at 425°F for 20–22 min to 165°F, then shred and toss with BBQ sauce.',
      'Steam the broccoli.',
      'Pack one container per lunch: a split potato, BBQ chicken and broccoli. Keep yogurt and green onion to add after reheating.',
    ], ['batch', 'meal-prep']),

  // ================= Single dinner (Saturday, for both) =================
  r('lemon-salmon-potatoes', 'Lemon Salmon, Potatoes & Green Beans', 'meal2', 35,
    [
      i('salmon', 8, 'two 4 oz fillets'),
      i('russet', 300),
      i('greenBeans', 2),
      i('oliveOil', 1),
      i('lemon', 0.5),
      i('garlic', 0.5),
    ],
    [
      'Move the salmon from the freezer to the fridge Friday night (or thaw sealed in cold water, 30 min).',
      'Heat oven to 425°F. Cube potatoes, toss with half the oil, pepper and a small pinch of salt. Roast 20 min.',
      'Add salmon and green beans (tossed in the rest of the oil and garlic) to the pan.',
      'Roast 12–14 min more until salmon flakes. Finish with plenty of lemon juice instead of extra salt.',
    ]),

  // ================= Alternates (swap in for variety) =================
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
      'Red meat night: fine now and then, but the base plan keeps it off the weekly rotation for your cholesterol.',
      'Bake sweet potatoes at 425°F for 45 min (or microwave 8–10 min).',
      'Pat steaks dry, trim any fat cap, and season with pepper and a light pinch of salt. Sear in a very hot pan 3–4 min per side for medium-rare (130°F). Rest 5 min, slice against the grain.',
      'Toss spinach and sliced avocado with olive oil, lemon and pepper.',
      'Split sweet potato and drizzle with honey.',
    ]),

  r('beef-taco-bowl', 'Beef Taco Bowl', 'meal2', 25,
    [
      i('beef', 6),
      i('rice', 0.45, 'dry'),
      i('blackBeans', 0.5),
      i('romaine', 1.5),
      i('salsa', 0.25),
      i('avocado', 0.25),
      i('greekYogurt', 0.125, 'sour-cream swap'),
      i('chiliPowder', 2),
      i('cumin', 1),
    ],
    [
      BATCH_DINNER,
      'Start a pot of brown rice.',
      'Brown the beef in a big skillet, 8 min, and drain the fat. Stir in chili powder, cumin and ½ cup water; simmer 3 min.',
      'Warm the black beans. Chop the romaine fresh each night so it stays crisp.',
      STORE,
      'Build bowls: rice, lettuce, beans, beef, salsa, a spoon of Greek yogurt and avocado.',
    ], ['batch', 'meal-prep']),

  r('chicken-fried-rice', 'Chicken Fried Rice', 'meal2', 25,
    [
      i('chicken', 6, 'diced ½-inch'),
      i('rice', 0.45, 'dry; day-old is best'),
      i('eggs', 1),
      i('broccoli', 1.5),
      i('pepper', 0.4),
      i('greenOnion', 1),
      i('tamari', 1),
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

  // ================= 30-minute preps (2026-12-29) =================
  // Start-to-finish in 30 minutes: 10-minute rice, quinoa, microwaved potatoes,
  // corn tortillas or lentil pasta instead of 40-minute brown rice. A two-night
  // dinner batch for both uses 1 lb of meat (pork is sold a little bigger).
  r('turkey-chili-potato', 'Turkey & Black Bean Chili Potato', 'meal2', 30,
    [
      i('turkey', 6),
      i('russet', 300, '1 medium'),
      i('blackBeans', 0.55),
      i('dicedTomatoes', 0.65),
      i('pepper', 0.5),
      i('onion', 0.35),
      i('chiliPowder', 2),
      i('cumin', 1),
      i('garlic', 0.5),
      i('oliveOil', 0.35),
      i('greekYogurt', 0.2, 'sour-cream swap'),
    ],
    [
      BATCH_DINNER,
      'Brown the turkey with diced onion and pepper in the oil in a big pot over medium-high, 7–8 min, until no pink is left. Drain any fat.',
      'Stir in garlic, chili powder and cumin for 1 min. Add the tomatoes with their juice, the rinsed beans and ½ cup water.',
      'Simmer 12–15 min. Meanwhile pierce the potatoes and microwave until soft, 6–8 min for one or 10–12 for several.',
      'Taste before salting; a squeeze of lemon or lime does more than salt here.',
      STORE,
      'Split a potato, ladle chili over it and top with Greek yogurt. Microwave a fresh potato on leftover nights.',
    ], ['batch', 'meal-prep']),

  r('turkey-egg-roll-bowl', 'Turkey Egg Roll Bowl', 'meal2', 20,
    [
      i('turkey', 6),
      i('slawMix', 2.25),
      i('instantRice', 1, 'dry'),
      i('eggs', 1),
      i('greenOnion', 1),
      i('tamari', 0.9),
      i('sesameOil', 1),
      i('garlic', 0.75),
      i('ginger', 0.5),
    ],
    [
      BATCH_DINNER,
      'Start the instant rice (about 10 min).',
      'Brown the turkey in your biggest skillet over medium-high, 6–7 min, until no pink is left.',
      'Add garlic, ginger and the slaw mix. Toss 3–4 min so the cabbage softens but keeps some crunch.',
      'Push it to one side, scramble the eggs in the space, then stir in tamari and sesame oil.',
      STORE,
      'Serve over rice with sliced green onion.',
    ], ['batch', 'meal-prep']),

  r('chicken-chickpea-curry', 'Chicken & Chickpea Tomato Curry', 'meal2', 30,
    [
      i('chicken', 6, 'diced ½-inch'),
      i('chickpeas', 0.55),
      i('dicedTomatoes', 0.65),
      i('instantRice', 0.8, 'dry'),
      i('spinach', 1.5),
      i('onion', 0.35),
      i('greekYogurt', 0.25, 'stirred in off the heat'),
      i('curryPowder', 2),
      i('garlic', 0.75),
      i('ginger', 0.4),
      i('oliveOil', 0.6),
    ],
    [
      BATCH_DINNER,
      'Cook diced onion in the oil in a deep skillet over medium-high, 4 min. Add chicken and cook 5 min.',
      'Stir in curry powder, garlic and ginger for 1 min, then add tomatoes and rinsed chickpeas. Simmer 10–12 min until the chicken is 165°F.',
      'Start the instant rice while it simmers.',
      'Wilt in the spinach. Take the pan off the heat, wait a minute, then stir in the yogurt so it stays creamy instead of splitting.',
      STORE,
      'Serve over rice.',
    ], ['batch', 'meal-prep']),

  r('lemon-chicken-bean-pasta', 'Lemon Chicken, White Bean & Spinach Pasta', 'meal2', 25,
    [
      i('chicken', 6, 'diced ½-inch'),
      i('pasta', 3, 'dry'),
      i('whiteBeans', 0.4),
      i('cherryTomatoes', 0.75),
      i('spinach', 2),
      i('parmesan', 1.5),
      i('lemon', 0.5),
      i('garlic', 1),
      i('italianSeasoning', 1),
      i('oliveOil', 0.75),
    ],
    [
      BATCH_DINNER,
      'Boil the red lentil pasta, tasting a minute early because it goes soft fast. Save a cup of the pasta water.',
      'Sear the chicken with Italian seasoning in half the oil over medium-high, 7–8 min, until 165°F.',
      'Add garlic and halved tomatoes for 2 min, then the rinsed beans, spinach and a splash of pasta water.',
      'Toss in the pasta, lemon juice, the rest of the oil and the parmesan. Loosen with more pasta water.',
      STORE,
      'Reheat with a spoonful of water so the pasta does not dry out.',
    ], ['batch', 'meal-prep']),

  r('honey-garlic-pork', 'Honey-Garlic Pork, Sweet Potato & Green Beans', 'meal2', 30,
    [
      i('pork', 7.5),
      i('sweetPotato', 1.25),
      i('greenBeans', 2),
      i('honey', 0.75),
      i('tamari', 0.6),
      i('garlic', 1),
      i('oliveOil', 1),
    ],
    [
      BATCH_DINNER,
      'Slice the pork into 1-inch medallions and pat dry. Pierce the sweet potatoes and microwave until soft, 8–12 min.',
      'Sear the pork in half the oil over medium-high, 3–4 min per side, until 145°F. Rest it on a plate 3 min.',
      'Microwave the green beans in their bag, then toss with the rest of the oil.',
      'Lower the heat and simmer honey, tamari, garlic and 2 tbsp water for 1 min. Turn the pork in the glaze.',
      STORE,
      'Mash the sweet potato with a fork and spoon any extra glaze on top.',
    ], ['batch', 'meal-prep']),

  r('greek-chicken-quinoa', 'Greek Chicken Quinoa Bowl', 'meal1', 30,
    [
      i('chicken', 8),
      i('quinoa', 0.45, 'dry'),
      i('chickpeas', 0.4),
      i('cucumber', 0.5),
      i('cherryTomatoes', 0.75),
      i('feta', 1.5),
      i('lemon', 0.5),
      i('italianSeasoning', 1),
      i('garlic', 0.5),
      i('oliveOil', 0.6),
    ],
    [
      BATCH_LUNCH,
      'Heat oven to 425°F. Slice the chicken into strips and toss with half the oil, Italian seasoning and garlic on a sheet pan. Roast 15–18 min until 165°F.',
      'Rinse the quinoa and simmer it in twice as much water, covered, 15 min. Fluff.',
      'Chop cucumber, halve tomatoes and rinse the chickpeas. Toss with lemon juice and the rest of the oil.',
      'Pack one container per lunch: quinoa, chicken, salad and feta. It is good cold, so there is nothing to reheat.',
    ], ['batch', 'meal-prep']),

  r('chicken-street-tacos', 'Chicken & Black Bean Tacos', 'meal1', 25,
    [
      i('chicken', 7, 'diced ½-inch'),
      i('cornTortillas', 4),
      i('blackBeans', 0.6),
      i('slawMix', 1),
      i('avocado', 0.33),
      i('salsa', 0.2),
      i('greekYogurt', 0.2, 'sour-cream swap'),
      i('chiliPowder', 2),
      i('cumin', 1),
      i('oliveOil', 0.35),
    ],
    [
      BATCH_LUNCH,
      'Toss the diced chicken with chili powder and cumin. Cook in the oil over medium-high, 7–8 min, until 165°F.',
      'Add the rinsed beans and a splash of water; warm 2 min.',
      'Pack chicken and beans in one container per lunch. Keep slaw mix, salsa and yogurt separate so nothing gets soggy.',
      'To eat: reheat the filling, warm 4 tortillas (30 seconds in a damp paper towel), then fill and top. Slice the avocado fresh.',
    ], ['batch', 'meal-prep']),

  r('turkey-egg-bites', 'Turkey & Pepper Egg Bites with Potatoes', 'meal1', 30,
    [
      i('eggs', 3),
      i('turkey', 3),
      i('greekYogurt', 0.25, 'blended into the eggs'),
      i('pepper', 0.5),
      i('spinach', 1),
      i('parmesan', 1),
      i('russet', 350, 'diced'),
      i('italianSeasoning', 0.5),
      i('oliveOil', 0.35),
      i('berries', 1, 'side'),
    ],
    [
      'A make-ahead stand-in for the Starbucks egg bites. One portion is about 4 bites. Use the "Cook batch" amounts above when you plan it for several days.',
      'Heat oven to 375°F and oil a muffin tin well (silicone releases best).',
      'Brown the turkey with Italian seasoning and diced pepper, 6 min, until no pink is left. Stir in the spinach to wilt.',
      'Blend eggs and yogurt until smooth. Divide the turkey between the cups, pour the egg over and top with parmesan. Bake 16–18 min until the centers are set (160°F).',
      'Meanwhile microwave the diced potatoes 5 min, then crisp them in the oil in a skillet, 8 min.',
      'Pack bites and potatoes together. Reheat 60–90 seconds, with thawed berries on the side. Eat within 4 days.',
    ], ['batch', 'meal-prep']),

  // ================= Weekend breakfasts (Meal 1) =================
  r('gf-protein-pancakes', 'GF Protein Pancakes', 'meal1', 20,
    [
      i('oats', 0.75),
      i('eggs', 2),
      i('whey', 1),
      i('milk', 0.25),
      i('bakingPowder', 0.5),
      i('banana', 1, 'half in batter, half on top'),
      i('berries', 1),
      i('peanutButter', 1),
      i('honey', 0.5),
    ],
    [
      'Blend oats into flour, then blend in eggs, whey, milk, half the banana and baking powder.',
      'Rest batter 3 min. Cook ¼-cup pancakes on a skillet wiped with olive oil over medium, 2 min per side.',
      'Warm berries in the microwave 1 min. Top pancakes with berries, banana, a swirl of peanut butter and honey.',
    ]),

  r('veggie-scramble-potatoes', 'Black Bean Veggie Scramble & Potatoes', 'meal1', 25,
    [
      i('eggs', 3),
      i('blackBeans', 0.5),
      i('russet', 350),
      i('onion', 0.25),
      i('spinach', 1.5),
      i('oliveOil', 0.5),
      i('salsa', 0.15),
      i('greekYogurt', 0.33, 'side, with berries'),
      i('berries', 0.5),
    ],
    [
      'Dice potatoes; microwave 4 min, then crisp in a skillet with oil and diced onion, 8–10 min.',
      'Whisk eggs with pepper (skip the salt; the salsa brings plenty).',
      'Scramble over low heat; fold in the black beans and spinach at the end to warm through.',
      'Serve with salsa, and Greek yogurt topped with berries on the side.',
    ]),

  // ================= Snacks (Nick) =================
  r('yogurt-berry-bowl', 'Greek Yogurt Berry Bowl', 'snack1', 3,
    [i('greekYogurt', 1), i('berries', 0.5, 'thawed'), i('oats', 0.5), i('walnuts', 0.125, '≈2 tbsp chopped'), i('honey', 1)],
    ['Spoon yogurt into a bowl. Top with berries (thaw overnight in the fridge), oats, walnuts and honey.']),

  r('overnight-protein-oats', 'Overnight Protein Oats', 'snack1', 5,
    [i('oats', 0.5), i('greekYogurt', 0.5), i('milk', 0.25), i('whey', 0.5), i('berries', 0.5), i('banana', 0.5), i('walnuts', 0.125, '≈2 tbsp chopped')],
    [
      'The night before: stir oats, yogurt, milk and whey in a jar until smooth.',
      'Top with berries, cover and refrigerate. In the morning add sliced banana and walnuts. Make 3 jars at once on Sunday if that is easier.',
    ]),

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
  'cottage-pineapple-ricecakes': 'overnight-protein-oats',
  'cottage-blueberry-walnut': 'overnight-protein-oats',
  'cottage-pineapple-almonds': 'overnight-protein-oats',
  'shake-apple': 'overnight-protein-oats',
  'pb-banana-shake-2': 'pb-banana-shake',
  'banana-ricecake-shake': 'pb-banana-shake',
  'shake-banana-cottage': 'pb-banana-shake',
  'yogurt-banana-pb': 'pb-banana-shake',
  'berry-almond-shake': 'berry-yogurt-shake',
  'yogurt-berries-walnuts': 'berry-yogurt-shake',
  // 2026-12-03: heart-healthier swaps after Nick's lipid panel
  'korean-beef-bowl': 'korean-chicken-bowl',
  'cottage-berry-ricecakes': 'overnight-protein-oats',
}
for (const [oldId, newId] of Object.entries(RETIRED)) RECIPE_BY_ID[oldId] = RECIPE_BY_ID[newId]

/**
 * The 7-day rotation, Monday first. Built from how Nick's household actually ate in
 * week 1: one big cook made two batches that lasted four days each.
 * - Sunday (main cook): a dinner batch for both of you (Sun–Wed) and Nick's lunches (Mon–Thu).
 * - Thursday (small cook, after a top-up shop): dinner Thu and Fri plus Nick's Friday lunch.
 * Saturday is salmon night (frozen, so it keeps if you eat out); weekend Meal 1 is a cooked breakfast.
 */
export const BASE_WEEK: Record<Slot, string>[] = [
  { meal1: 'chicken-fajita-bowl', snack1: 'yogurt-berry-bowl', meal2: 'turkey-meatballs-gf-pasta', snack2: 'pb-banana-shake' },
  { meal1: 'chicken-fajita-bowl', snack1: 'overnight-protein-oats', meal2: 'turkey-meatballs-gf-pasta', snack2: 'berry-yogurt-shake' },
  { meal1: 'chicken-fajita-bowl', snack1: 'yogurt-berry-bowl', meal2: 'turkey-meatballs-gf-pasta', snack2: 'pb-banana-shake' },
  { meal1: 'chicken-fajita-bowl', snack1: 'overnight-protein-oats', meal2: 'korean-chicken-bowl', snack2: 'berry-yogurt-shake' },
  { meal1: 'korean-chicken-bowl', snack1: 'yogurt-berry-bowl', meal2: 'korean-chicken-bowl', snack2: 'pb-banana-shake' },
  { meal1: 'gf-protein-pancakes', snack1: 'overnight-protein-oats', meal2: 'lemon-salmon-potatoes', snack2: 'berry-yogurt-shake' },
  { meal1: 'veggie-scramble-potatoes', snack1: 'yogurt-berry-bowl', meal2: 'turkey-meatballs-gf-pasta', snack2: 'pb-banana-shake' },
]

export const SLOT_LABEL: Record<Slot, string> = {
  meal1: 'Meal 1',
  snack1: 'Snack 1',
  meal2: 'Meal 2',
  snack2: 'Snack 2',
}
export const SLOTS: Slot[] = ['meal1', 'snack1', 'meal2', 'snack2']
