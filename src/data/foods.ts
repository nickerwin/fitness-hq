import type { Aisle } from '../types'

/**
 * Everything the meal plan buys, with how it is sold and what it costs.
 *
 * Macros are per `unit` (raw weight for meat, dry for rice/oats/pasta).
 * Prices are estimates for Nashville-area Kroger/Walmart in late 2026, store
 * brand where it is gluten-free. They are rough on purpose: the point is to
 * keep the week near budget, not to match a receipt to the cent.
 *
 * `sizes` are the packages a store actually sells, in `unit`s. The grocery
 * list picks the cheapest mix of packages that covers the week.
 * `keeps` means a leftover package lasts into next week (freezer, pantry,
 * long fridge life), so the week is charged only for what it uses.
 */
export interface FoodPack {
  qty: number
  label: string
  price: number
}

export interface Food {
  name: string
  unit: string
  aisle: Aisle
  /** kcal, protein, carbs, fat per unit */
  per: [number, number, number, number]
  /** fiber (g), saturated fat (g), sodium (mg) per unit, before any salt you add */
  heart?: [number, number, number]
  sizes: FoodPack[]
  keeps?: boolean
  note?: string
}

const P: Aisle = 'Produce'
const M: Aisle = 'Meat & Seafood'
const D: Aisle = 'Dairy & Eggs'
const G: Aisle = 'Pantry & Grains'
const F: Aisle = 'Frozen'
const S: Aisle = 'Supplements'
const C: Aisle = 'Condiments & Oils'
const N: Aisle = 'Nuts & Snacks'

/** By-weight meat sold in trays of varying weight: offer half-pound steps. */
function byWeight(perLb: number, maxLb = 6): FoodPack[] {
  const out: FoodPack[] = []
  for (let lb = 1; lb <= maxLb; lb += 0.5) out.push({ qty: lb * 16, label: `about ${lb} lb`, price: perLb * lb })
  return out
}

export const FOODS = {
  // ---------- Meat & Seafood ----------
  chicken: {
    name: 'Chicken breast, boneless skinless', unit: 'oz', aisle: M, per: [30, 5.6, 0, 0.7],
    sizes: byWeight(3.29), note: 'family pack is cheapest per lb',
  },
  beef: {
    name: 'Ground beef, 93% lean', unit: 'oz', aisle: M, per: [42.5, 5.75, 0, 2],
    sizes: [{ qty: 16, label: '1 lb pack', price: 6.79 }],
  },
  turkey: {
    name: 'Ground turkey, 93% lean', unit: 'oz', aisle: M, per: [40, 5.5, 0, 2],
    sizes: [{ qty: 16, label: '1 lb pack', price: 5.29 }],
  },
  sirloin: {
    name: 'Top sirloin steak', unit: 'oz', aisle: M, per: [45, 6.2, 0, 2.2],
    sizes: [{ qty: 16, label: '1 lb (2 steaks)', price: 9.99 }],
  },
  pork: {
    name: 'Pork tenderloin', unit: 'oz', aisle: M, per: [31, 5.9, 0, 0.6],
    sizes: [{ qty: 20, label: 'about 1¼ lb', price: 5.99 }], note: 'plain, not pre-marinated (marinades add salt and sometimes gluten)',
  },

  // ---------- Produce ----------
  banana: { name: 'Bananas', unit: 'each', aisle: P, per: [105, 1.3, 27, 0.4], sizes: [{ qty: 1, label: 'banana', price: 0.25 }] },
  russet: {
    name: 'Russet potatoes', unit: 'g', aisle: P, per: [0.79, 0.021, 0.18, 0.001], keeps: true,
    sizes: [{ qty: 2268, label: '5 lb bag', price: 3.49 }],
  },
  sweetPotato: { name: 'Sweet potatoes, large', unit: 'each', aisle: P, per: [260, 4.7, 60, 0.2], sizes: [{ qty: 1, label: 'sweet potato', price: 1.15 }] },
  onion: {
    name: 'Yellow onions', unit: 'each', aisle: P, per: [60, 1.6, 14, 0.1], keeps: true,
    sizes: [{ qty: 1, label: 'onion', price: 0.89 }, { qty: 6, label: '3 lb bag', price: 2.99 }],
  },
  pepper: {
    name: 'Bell peppers', unit: 'each', aisle: P, per: [40, 1.5, 9.5, 0.4],
    sizes: [{ qty: 1, label: 'pepper', price: 1.09 }, { qty: 3, label: '3-pack', price: 2.99 }],
  },
  avocado: {
    name: 'Avocados', unit: 'each', aisle: P, per: [240, 3, 12.8, 22],
    sizes: [{ qty: 1, label: 'avocado', price: 0.98 }, { qty: 4, label: 'bag of 4', price: 3.48 }],
  },
  romaine: {
    name: 'Romaine hearts', unit: 'cup', aisle: P, per: [8, 0.6, 1.5, 0.1],
    sizes: [{ qty: 6, label: '1 head', price: 1.79 }, { qty: 12, label: '3 hearts', price: 3.29 }],
  },
  spinach: {
    name: 'Baby spinach', unit: 'cup', aisle: P, per: [7, 0.9, 1.1, 0.1],
    sizes: [{ qty: 5, label: '5 oz bag', price: 2.29 }, { qty: 10, label: '10 oz bag', price: 2.99 }],
  },
  greenOnion: {
    name: 'Green onions', unit: 'stalk', aisle: P, per: [5, 0.3, 1, 0],
    sizes: [{ qty: 7, label: 'bunch', price: 0.99 }],
  },
  lemon: { name: 'Lemons', unit: 'each', aisle: P, per: [12, 0.4, 4, 0.1], sizes: [{ qty: 1, label: 'lemon', price: 0.69 }] },
  slawMix: {
    name: 'Coleslaw mix (shredded cabbage)', unit: 'cup', aisle: P, per: [20, 1, 4.5, 0],
    sizes: [{ qty: 6, label: '14 oz bag', price: 1.98 }], note: 'no dressing',
  },
  cucumber: { name: 'Cucumbers', unit: 'each', aisle: P, per: [45, 2, 11, 0.3], sizes: [{ qty: 1, label: 'cucumber', price: 0.79 }] },
  cherryTomatoes: {
    name: 'Cherry tomatoes', unit: 'cup', aisle: P, per: [27, 1.3, 5.8, 0.3],
    sizes: [{ qty: 2, label: '1 pint', price: 2.48 }],
  },

  // ---------- Dairy & Eggs ----------
  eggs: {
    name: 'Eggs, large', unit: 'each', aisle: D, per: [72, 6.3, 0.4, 4.8], keeps: true,
    sizes: [{ qty: 12, label: '12 ct', price: 2.99 }, { qty: 18, label: '18 ct', price: 3.99 }],
  },
  greekYogurt: {
    name: 'Greek yogurt, plain nonfat', unit: 'cup', aisle: D, per: [130, 23, 8, 0],
    sizes: [{ qty: 4, label: '32 oz tub', price: 4.49 }],
  },
  cottage: {
    name: 'Cottage cheese, 2%', unit: 'cup', aisle: D, per: [180, 26, 6, 5],
    sizes: [{ qty: 2, label: '16 oz tub', price: 2.79 }, { qty: 3, label: '24 oz tub', price: 3.79 }],
  },
  milk: {
    name: 'Milk, 1%', unit: 'cup', aisle: D, per: [102, 8.2, 12.2, 2.4],
    sizes: [{ qty: 8, label: 'half gallon', price: 2.49 }, { qty: 16, label: 'gallon', price: 3.49 }],
  },
  cheddar: {
    name: 'Shredded cheddar', unit: 'cup', aisle: D, per: [440, 28, 4, 36], keeps: true,
    sizes: [{ qty: 2, label: '8 oz bag', price: 2.49 }], note: 'freezes well',
  },
  parmesan: {
    name: 'Grated parmesan', unit: 'tbsp', aisle: D, per: [22, 2, 0.2, 1.5], keeps: true,
    sizes: [{ qty: 45, label: '8 oz shaker', price: 3.49 }],
  },
  feta: {
    name: 'Crumbled feta', unit: 'tbsp', aisle: D, per: [25, 1.3, 0.4, 2], keeps: true,
    sizes: [{ qty: 12, label: '4 oz tub', price: 2.98 }], note: 'freezes fine',
  },

  // ---------- Pantry & Grains ----------
  rice: {
    name: 'Brown rice', unit: 'cup', aisle: G, per: [685, 14.6, 143, 5.4], keeps: true,
    sizes: [{ qty: 12, label: '5 lb bag', price: 5.48 }], note: 'listed dry',
  },
  pasta: {
    name: 'Red lentil pasta', unit: 'oz', aisle: G, per: [90, 6.5, 17, 0.75], keeps: true,
    sizes: [{ qty: 8.8, label: '8.8 oz box', price: 2.48 }], note: 'GF, e.g. Barilla Red Lentil',
  },
  blackBeans: {
    name: 'Black beans, canned', unit: 'cup', aisle: G, per: [220, 14, 40, 1], keeps: true,
    sizes: [{ qty: 1.5, label: '15 oz can', price: 0.88 }], note: 'no salt added; rinse',
  },
  instantRice: {
    name: 'Instant brown rice', unit: 'cup', aisle: G, per: [320, 7, 68, 2.5], keeps: true,
    sizes: [{ qty: 4.5, label: '14 oz box', price: 2.78 }], note: 'plain, 10-minute; listed dry',
  },
  quinoa: {
    name: 'Quinoa', unit: 'cup', aisle: G, per: [625, 24, 109, 10], keeps: true,
    sizes: [{ qty: 2, label: '12 oz bag', price: 2.98 }], note: 'listed dry',
  },
  cornTortillas: {
    name: 'Corn tortillas, 6-inch', unit: 'each', aisle: G, per: [55, 1.4, 11.5, 0.7], keeps: true,
    sizes: [{ qty: 30, label: '30 ct pack', price: 2.28 }], note: 'labeled GF; freezes well',
  },
  chickpeas: {
    name: 'Chickpeas, canned', unit: 'cup', aisle: G, per: [240, 12, 40, 4], keeps: true,
    sizes: [{ qty: 1.5, label: '15 oz can', price: 0.98 }], note: 'no salt added; rinse',
  },
  whiteBeans: {
    name: 'Cannellini beans, canned', unit: 'cup', aisle: G, per: [220, 14, 40, 0.8], keeps: true,
    sizes: [{ qty: 1.5, label: '15 oz can', price: 0.98 }], note: 'no salt added; rinse',
  },
  dicedTomatoes: {
    name: 'Diced tomatoes, canned', unit: 'cup', aisle: G, per: [45, 2, 10, 0.3], keeps: true,
    sizes: [{ qty: 1.75, label: '14.5 oz can', price: 0.98 }], note: 'no salt added',
  },
  oats: {
    name: 'Rolled oats', unit: 'cup', aisle: G, per: [300, 10, 54, 5], keeps: true,
    sizes: [{ qty: 10, label: '32 oz bag', price: 6.48 }], note: 'certified GF',
  },
  riceCakes: {
    name: 'Rice cakes', unit: 'each', aisle: N, per: [35, 0.7, 7.3, 0.3], keeps: true,
    sizes: [{ qty: 14, label: '14 ct sleeve', price: 2.98 }],
  },
  marinara: {
    name: 'Marinara sauce', unit: 'cup', aisle: G, per: [140, 4, 22, 4],
    sizes: [{ qty: 2.75, label: '24 oz jar', price: 2.98 }], note: 'no salt added (e.g. Prego); GF',
  },
  salsa: {
    name: 'Salsa', unit: 'cup', aisle: C, per: [80, 3, 16, 0], keeps: true,
    sizes: [{ qty: 2, label: '16 oz jar', price: 2.48 }], note: 'keeps 2 weeks open',
  },
  bbq: {
    name: 'BBQ sauce', unit: 'tbsp', aisle: C, per: [35, 0, 8, 0], keeps: true,
    sizes: [{ qty: 18, label: '18 oz bottle', price: 2.48 }], note: "GF, e.g. Sweet Baby Ray's",
  },
  peanutButter: {
    name: 'Peanut butter', unit: 'tbsp', aisle: N, per: [95, 4, 3.5, 8], keeps: true,
    sizes: [{ qty: 28, label: '16 oz jar', price: 2.48 }],
  },
  walnuts: {
    name: 'Walnuts', unit: 'cup', aisle: N, per: [765, 18, 16, 76], keeps: true,
    sizes: [{ qty: 2, label: '8 oz bag', price: 4.48 }], note: 'omega-3s; good for cholesterol',
  },
  honey: {
    name: 'Honey', unit: 'tbsp', aisle: C, per: [64, 0, 17, 0], keeps: true,
    sizes: [{ qty: 22, label: '16 oz bottle', price: 4.98 }],
  },

  // ---------- Frozen ----------
  berries: {
    name: 'Frozen mixed berries', unit: 'cup', aisle: F, per: [70, 1, 17, 0.5], keeps: true,
    sizes: [{ qty: 9.5, label: '3 lb bag', price: 8.97 }],
  },
  broccoli: {
    name: 'Frozen broccoli florets', unit: 'cup', aisle: F, per: [26, 2.4, 4.6, 0.3], keeps: true,
    sizes: [{ qty: 10, label: '32 oz bag', price: 3.68 }],
  },
  greenBeans: {
    name: 'Frozen green beans', unit: 'cup', aisle: F, per: [35, 2, 8, 0.1], keeps: true,
    sizes: [{ qty: 3.5, label: '12 oz steam bag', price: 1.24 }],
  },
  salmon: {
    name: 'Salmon fillets, frozen', unit: 'oz', aisle: F, per: [58, 5.6, 0, 3.6], keeps: true, note: 'individually wrapped',
    sizes: [{ qty: 32, label: '2 lb bag', price: 16.48 }],
  },

  // ---------- Condiments, oils, spices (pantry) ----------
  oliveOil: {
    name: 'Olive oil', unit: 'tbsp', aisle: C, per: [120, 0, 0, 14], keeps: true,
    sizes: [{ qty: 34, label: '17 oz bottle', price: 6.98 }],
  },
  tamari: {
    name: 'Reduced-sodium tamari', unit: 'tbsp', aisle: C, per: [10, 2, 1, 0], keeps: true,
    sizes: [{ qty: 20, label: '10 oz bottle', price: 4.48 }],
  },
  sesameOil: {
    name: 'Toasted sesame oil', unit: 'tsp', aisle: C, per: [40, 0, 0, 4.5], keeps: true,
    sizes: [{ qty: 30, label: '5 oz bottle', price: 3.48 }],
  },
  tacoSeasoning: {
    name: 'Taco seasoning', unit: 'tbsp', aisle: C, per: [20, 0, 4, 0], keeps: true,
    sizes: [{ qty: 3, label: 'packet', price: 0.68 }], note: 'GF',
  },
  chiliPowder: {
    name: 'Chili powder', unit: 'tsp', aisle: C, per: [8, 0.4, 1.4, 0.4], keeps: true,
    sizes: [{ qty: 30, label: 'jar', price: 1.48 }], note: 'salt-free taco/fajita spice with cumin',
  },
  cumin: {
    name: 'Ground cumin', unit: 'tsp', aisle: C, per: [8, 0.4, 0.9, 0.5], keeps: true,
    sizes: [{ qty: 30, label: 'jar', price: 1.48 }],
  },
  curryPowder: {
    name: 'Curry powder', unit: 'tsp', aisle: C, per: [7, 0.3, 1.2, 0.3], keeps: true,
    sizes: [{ qty: 24, label: 'jar', price: 1.98 }], note: 'salt-free, GF',
  },
  italianSeasoning: {
    name: 'Italian seasoning', unit: 'tsp', aisle: C, per: [3, 0, 0.6, 0], keeps: true,
    sizes: [{ qty: 40, label: 'jar', price: 1.48 }],
  },
  garlic: {
    name: 'Minced garlic (jar)', unit: 'tsp', aisle: C, per: [4, 0.2, 1, 0], keeps: true,
    sizes: [{ qty: 48, label: '8 oz jar', price: 2.48 }],
  },
  ginger: {
    name: 'Ground ginger', unit: 'tsp', aisle: C, per: [6, 0.2, 1.3, 0.1], keeps: true,
    sizes: [{ qty: 30, label: 'jar', price: 1.98 }],
  },
  bakingPowder: {
    name: 'Baking powder', unit: 'tsp', aisle: G, per: [2, 0, 1, 0], keeps: true,
    sizes: [{ qty: 48, label: '8 oz can', price: 1.48 }], note: 'GF',
  },

  // ---------- Supplements ----------
  whey: {
    name: 'Whey protein', unit: 'scoop', aisle: S, per: [120, 24, 3, 1.5], keeps: true,
    sizes: [{ qty: 74, label: '5 lb tub', price: 59.99 }], note: 'GF-certified',
  },
} satisfies Record<string, Food>

export type FoodKey = keyof typeof FOODS
// Fiber (g), saturated fat (g), sodium (mg) per unit. USDA-style estimates for
// the store-brand versions named above (no-salt-added beans and marinara,
// reduced-sodium tamari). Added salt is not counted.
const HEART: Record<string, [number, number, number]> = {
  chicken: [0, 0.18, 19], beef: [0, 0.85, 19], turkey: [0, 0.55, 22], sirloin: [0, 0.85, 15],
  banana: [3.1, 0.1, 1], russet: [0.022, 0, 0.06], sweetPotato: [9, 0.1, 165], onion: [2.6, 0, 6],
  pepper: [3, 0.1, 5], avocado: [10, 3.2, 10], romaine: [1, 0, 4], spinach: [0.7, 0, 24],
  greenOnion: [0.4, 0, 2], lemon: [0.3, 0, 0],
  eggs: [0, 1.6, 71], greekYogurt: [0, 0.3, 85], cottage: [0, 2.8, 700], milk: [0, 1.5, 107],
  cheddar: [0, 21, 700], parmesan: [0, 1, 85],
  rice: [6.5, 1.1, 13], pasta: [3, 0.1, 5], blackBeans: [15, 0.2, 20], oats: [8, 0.9, 5],
  riceCakes: [0.4, 0.1, 30], marinara: [3.5, 0.5, 60], salsa: [3, 0, 1600], bbq: [0, 0, 150],
  peanutButter: [1, 1.6, 70], walnuts: [8, 7, 2], honey: [0, 0, 1],
  berries: [4.5, 0, 2], broccoli: [2.4, 0, 20], greenBeans: [3, 0, 2], salmon: [0, 0.7, 13],
  oliveOil: [0, 1.9, 0], tamari: [0, 0, 700], sesameOil: [0, 0.6, 0], tacoSeasoning: [0.5, 0, 1200],
  chiliPowder: [0.9, 0.1, 20], cumin: [0.2, 0, 4], italianSeasoning: [0.3, 0, 1], garlic: [0.1, 0, 15],
  pork: [0, 0.2, 15], slawMix: [2, 0, 14], cucumber: [1.5, 0.1, 6], cherryTomatoes: [1.8, 0, 7], feta: [0, 1.3, 87],
  instantRice: [3.5, 0.5, 10], quinoa: [12, 1.2, 9], cornTortillas: [1.6, 0.1, 10], chickpeas: [11, 0.4, 20],
  whiteBeans: [11, 0.2, 30], dicedTomatoes: [3, 0, 40], curryPowder: [1.1, 0, 1],
  ginger: [0.2, 0, 1], bakingPowder: [0, 0, 480], whey: [0, 1, 130],
}

export const FOOD: Record<string, Food> = Object.fromEntries(
  Object.entries(FOODS).map(([k, f]) => [k, { ...(f as Food), heart: HEART[k] }]),
)
