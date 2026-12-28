import foodFallback from '../assets/food-fallback.svg';

/*
 * Step 5 only. This module holds identifiers, timings, images and structure.
 * Every user-visible word is looked up from suggestions.enhanced.* in the
 * translation files, so all seven languages stay in sync.
 *
 * Portions and calories are approximate general nutrition information. They are
 * not personal prescriptions, calorie targets, or medical advice.
 */

export const FOOD_FALLBACK = foodFallback;

// Each id maps to suggestions.enhanced.foods.<id> in every translation file.
export const FOOD_IDS = [
  'idli', 'dosa', 'upma', 'poha', 'chapati', 'rice', 'dal', 'vegetables', 'fruits',
  'milk', 'curd', 'nuts', 'seeds', 'paneer', 'pulses', 'leafyVegetables', 'banana',
  'sprouts', 'buttermilk', 'boiledEgg', 'omelette', 'eggCurry', 'chickenCurry',
  'chickenSoup', 'fish', 'sweetCorn', 'fruitSalad', 'vegetableSandwich',
  'eggSandwich', 'homemadePopcorn', 'potatoCutlets', 'vegetableRolls',
  'peanutChikki', 'sproutsChaat', 'bananaPancakes', 'tea', 'khichdi',
  'sambar', 'vegetableCurry',
];

export const EATING_STYLES = [
  {
    id: 'vegetarian',
    icon: 'Leaf',
    color: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    chip: 'bg-emerald-100 text-emerald-800',
    foods: ['fruits', 'vegetables', 'leafyVegetables', 'dal', 'pulses', 'paneer', 'milk', 'curd', 'nuts', 'seeds'],
  },
  {
    id: 'nonVegetarian',
    icon: 'Fish',
    color: 'border-rose-200 bg-rose-50 text-rose-800',
    chip: 'bg-rose-100 text-rose-800',
    foods: ['boiledEgg', 'omelette', 'chickenCurry', 'chickenSoup', 'fish', 'rice', 'vegetables'],
  },
  {
    id: 'eggetarian',
    icon: 'Egg',
    color: 'border-amber-200 bg-amber-50 text-amber-800',
    chip: 'bg-amber-100 text-amber-800',
    foods: ['boiledEgg', 'omelette', 'eggCurry', 'paneer', 'milk', 'dal', 'vegetables', 'fruits'],
  },
];

export const MEAL_SCHEDULE = [
  {
    id: 'earlyMorning',
    time: '6:30–7:00 AM',
    icon: 'Sunrise',
    color: 'bg-amber-50 text-amber-700',
    options: {
      vegetarian: ['milk', 'banana', 'nuts', 'seeds'],
      nonVegetarian: ['milk', 'boiledEgg', 'nuts', 'fruits'],
      eggetarian: ['milk', 'boiledEgg', 'banana', 'nuts'],
    },
    picks: { child: 'milk', teen: 'nuts', adult: 'nuts', senior: 'milk' },
  },
  {
    id: 'breakfast',
    time: '8:00–8:30 AM',
    icon: 'Sun',
    color: 'bg-orange-50 text-orange-700',
    options: {
      vegetarian: ['idli', 'dosa', 'upma', 'poha', 'milk'],
      nonVegetarian: ['omelette', 'chapati', 'vegetables', 'milk'],
      eggetarian: ['idli', 'omelette', 'poha', 'milk'],
    },
    picks: { child: 'idli', teen: 'dosa', adult: 'poha', senior: 'idli' },
  },
  {
    id: 'midMorning',
    time: '10:30–11:00 AM',
    icon: 'Coffee',
    color: 'bg-lime-50 text-lime-700',
    options: {
      vegetarian: ['fruits', 'curd', 'sprouts', 'buttermilk'],
      nonVegetarian: ['boiledEgg', 'fruits', 'buttermilk'],
      eggetarian: ['boiledEgg', 'fruits', 'curd'],
    },
    picks: { child: 'fruits', teen: 'fruits', adult: 'buttermilk', senior: 'curd' },
  },
  {
    id: 'lunch',
    time: '12:30–1:30 PM',
    icon: 'Utensils',
    color: 'bg-emerald-50 text-emerald-700',
    options: {
      vegetarian: ['rice', 'dal', 'chapati', 'vegetables', 'curd'],
      nonVegetarian: ['rice', 'chickenCurry', 'dal', 'vegetables'],
      eggetarian: ['rice', 'dal', 'eggCurry', 'vegetables', 'curd'],
    },
    picks: { child: 'rice', teen: 'dal', adult: 'dal', senior: 'khichdi' },
  },
  {
    id: 'evening',
    time: '4:00–5:00 PM',
    icon: 'Sunset',
    color: 'bg-amber-50 text-amber-700',
    options: {
      vegetarian: ['vegetableSandwich', 'sweetCorn', 'fruitSalad', 'tea'],
      nonVegetarian: ['eggSandwich', 'sweetCorn', 'fruitSalad', 'tea'],
      eggetarian: ['eggSandwich', 'vegetableSandwich', 'fruitSalad', 'tea'],
    },
    picks: { child: 'sweetCorn', teen: 'fruitSalad', adult: 'tea', senior: 'fruitSalad' },
  },
  {
    id: 'dinner',
    time: '7:00–8:00 PM',
    icon: 'Moon',
    color: 'bg-indigo-50 text-indigo-700',
    options: {
      vegetarian: ['chapati', 'dal', 'vegetables', 'rice'],
      nonVegetarian: ['fish', 'rice', 'vegetables', 'dal'],
      eggetarian: ['paneer', 'chapati', 'dal', 'vegetables'],
    },
    picks: { child: 'dal', teen: 'vegetables', adult: 'vegetables', senior: 'khichdi' },
  },
  {
    id: 'bedtime',
    time: '8:30–9:00 PM',
    icon: 'MoonStar',
    color: 'bg-violet-50 text-violet-700',
    optional: true,
    options: {
      vegetarian: ['milk', 'nuts'],
      nonVegetarian: ['milk', 'nuts'],
      eggetarian: ['milk', 'nuts'],
    },
    picks: { child: 'milk', teen: 'nuts', adult: 'nuts', senior: 'milk' },
  },
];

const photo = (id) => `https://images.unsplash.com/photo-${id}?w=1000&q=85`;

export const KIDS_SNACK_IMAGE = photo('1596797038530-2c107229654b');

export const KIDS_SNACKS = [
  { id: 'vegetableSandwich', image: photo('1525351484163-7529414344d8') },
  { id: 'sweetCorn', image: photo('1551754655-cd27e38d2076') },
  { id: 'fruitSalad', image: photo('1490645935967-10de6ba17061') },
  { id: 'homemadePopcorn', image: photo('1611080626919-7cf5a9dbab5b') },
  { id: 'potatoCutlets', image: photo('1590080875515-8a3a8dc5735e') },
  { id: 'vegetableRolls', image: photo('1546069901-ba9599a7e63c') },
  { id: 'idli', image: photo('1631452180519-c014fe946bc7') },
  { id: 'dosa', image: photo('1626082927389-6cd097cdc6ec') },
  { id: 'poha', image: photo('1482049016688-2d3e1b311543') },
  { id: 'peanutChikki', image: photo('1608039829572-78524f79c4c7') },
  { id: 'sproutsChaat', image: photo('1512621776951-a57141f2eefd') },
  { id: 'bananaPancakes', image: photo('1567620905732-2d1ec7ab7445') },
  { id: 'eggSandwich', image: photo('1533089860892-a7c6f0a88666') },
];

// The six existing sector ids are reused — no new sector ids are introduced.
export const SECTOR_FOODS = [
  { id: 'deficiencies', icon: 'Apple', color: 'bg-emerald-50 text-emerald-700' },
  { id: 'dehydration', icon: 'Droplets', color: 'bg-sky-50 text-sky-700' },
  { id: 'malnutrition', icon: 'Wheat', color: 'bg-amber-50 text-amber-700' },
  { id: 'bloodPressure', icon: 'Gauge', color: 'bg-rose-50 text-rose-700' },
  { id: 'diabetes', icon: 'Activity', color: 'bg-violet-50 text-violet-700' },
  { id: 'anaemia', icon: 'HeartPulse', color: 'bg-pink-50 text-pink-700' },
];

/* -------------------------------------------------------------------------- */
/*  Age bands: the exact four groups requested                                */
/* -------------------------------------------------------------------------- */

export const AGE_BANDS = [
  { id: 'child', min: 5, max: 12, icon: 'Baby' },
  { id: 'teen', min: 13, max: 18, icon: 'User' },
  { id: 'adult', min: 19, max: 59, icon: 'Utensils' },
  { id: 'senior', min: 60, max: Infinity, icon: 'HeartHandshake' },
];

/** Returns one of the four exact bands, or null for under-5 / missing age. */
export function getAgeBand(age) {
  const value = Number(age);
  if (!Number.isFinite(value) || value < 5) return null;
  if (value <= 12) return 'child';
  if (value <= 18) return 'teen';
  if (value <= 59) return 'adult';
  return 'senior';
}

/** Adds safe states for young children and missing ages. */
export function getAgeStatus(age) {
  const value = Number(age);
  if (!Number.isFinite(value) || value <= 0) return 'unknown';
  if (value < 5) return 'under5';
  return getAgeBand(value) || 'unknown';
}

export function getWeightBand(weight) {
  const value = Number(weight);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value < 50) return 'low';
  if (value <= 80) return 'balanced';
  return 'high';
}

export function normalizeStyle(value) {
  return EATING_STYLES.some((style) => style.id === value) ? value : 'vegetarian';
}

/* -------------------------------------------------------------------------- */
/*  Food metadata: unit, per-unit kcal, four age portions, benefit and timing  */
/* -------------------------------------------------------------------------- */

/*
 * `unit` is a key inside suggestions.enhanced.units. `kcal` is per one unit.
 * `portions` holds approximate amounts for child / teen / adult / senior.
 * `benefit` is a key inside suggestions.enhanced.benefits.
 * `group` controls which eating styles may show the food.
 */
export const FOOD_META = {
  idli: { unit: 'mediumPiece', kcal: 60, portions: { child: 2, teen: 3, adult: 2, senior: 1 }, benefit: 'grains', group: 'vegetarian', meals: ['breakfast', 'evening'] },
  dosa: { unit: 'mediumPiece', kcal: 120, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'grains', group: 'vegetarian', meals: ['breakfast'] },
  upma: { unit: 'cookedCup', kcal: 180, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.5 }, benefit: 'grains', group: 'vegetarian', meals: ['breakfast'] },
  poha: { unit: 'cookedCup', kcal: 160, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.5 }, benefit: 'grains', group: 'vegetarian', meals: ['breakfast'] },
  chapati: { unit: 'piece', kcal: 100, portions: { child: 1, teen: 2, adult: 2, senior: 1 }, benefit: 'grains', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  rice: { unit: 'cookedCup', kcal: 200, portions: { child: 0.5, teen: 1.5, adult: 1, senior: 0.75 }, benefit: 'grains', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  dal: { unit: 'cup', kcal: 150, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.75 }, benefit: 'protein', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  vegetables: { unit: 'cup', kcal: 80, portions: { child: 0.5, teen: 1, adult: 0.5, senior: 0.5 }, benefit: 'vegetables', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  fruits: { unit: 'piece', kcal: 80, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'fruits', group: 'vegetarian', meals: ['midMorning', 'evening'] },
  milk: { unit: 'ml', kcal: 0.6, portions: { child: 150, teen: 250, adult: 200, senior: 150 }, benefit: 'dairy', group: 'vegetarian', meals: ['earlyMorning', 'breakfast', 'bedtime'] },
  curd: { unit: 'grams', kcal: 0.6, portions: { child: 100, teen: 150, adult: 150, senior: 100 }, benefit: 'dairy', group: 'vegetarian', meals: ['midMorning', 'lunch'] },
  nuts: { unit: 'grams', kcal: 6, portions: { child: 5, teen: 15, adult: 10, senior: 10 }, benefit: 'nutsSeeds', group: 'vegetarian', meals: ['earlyMorning', 'midMorning', 'bedtime'] },
  seeds: { unit: 'grams', kcal: 5.5, portions: { child: 5, teen: 10, adult: 10, senior: 10 }, benefit: 'nutsSeeds', group: 'vegetarian', meals: ['earlyMorning', 'midMorning'] },
  paneer: { unit: 'grams', kcal: 2.6, portions: { child: 50, teen: 100, adult: 50, senior: 50 }, benefit: 'dairy', group: 'vegetarian', meals: ['dinner'] },
  pulses: { unit: 'cup', kcal: 180, portions: { child: 0.5, teen: 1, adult: 0.75, senior: 0.5 }, benefit: 'protein', group: 'vegetarian', meals: ['lunch'] },
  leafyVegetables: { unit: 'cup', kcal: 40, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.75 }, benefit: 'leafy', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  banana: { unit: 'mediumPiece', kcal: 105, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.5 }, benefit: 'fruits', group: 'vegetarian', meals: ['earlyMorning', 'midMorning'] },
  sprouts: { unit: 'cup', kcal: 80, portions: { child: 0.25, teen: 0.5, adult: 0.5, senior: 0.5 }, benefit: 'protein', group: 'vegetarian', meals: ['midMorning'] },
  buttermilk: { unit: 'ml', kcal: 0.4, portions: { child: 150, teen: 200, adult: 200, senior: 150 }, benefit: 'drinks', group: 'vegetarian', meals: ['midMorning'] },
  boiledEgg: { unit: 'piece', kcal: 70, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'eggs', group: 'egg', meals: ['earlyMorning', 'midMorning'] },
  omelette: { unit: 'piece', kcal: 100, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'eggs', group: 'egg', meals: ['breakfast'] },
  eggCurry: { unit: 'piece', kcal: 110, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'eggs', group: 'egg', meals: ['lunch'] },
  chickenCurry: { unit: 'grams', kcal: 1.5, portions: { child: 50, teen: 100, adult: 100, senior: 75 }, benefit: 'chicken', group: 'nonVegetarian', meals: ['lunch'] },
  chickenSoup: { unit: 'cup', kcal: 80, portions: { child: 1, teen: 1.5, adult: 1, senior: 1 }, benefit: 'soup', group: 'nonVegetarian', meals: ['lunch', 'dinner'] },
  fish: { unit: 'grams', kcal: 1.3, portions: { child: 50, teen: 100, adult: 100, senior: 75 }, benefit: 'fish', group: 'nonVegetarian', meals: ['dinner'] },
  sweetCorn: { unit: 'cup', kcal: 100, portions: { child: 0.5, teen: 1, adult: 0.5, senior: 0.5 }, benefit: 'vegetables', group: 'vegetarian', meals: ['evening'] },
  fruitSalad: { unit: 'cup', kcal: 90, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.5 }, benefit: 'fruits', group: 'vegetarian', meals: ['evening'] },
  vegetableSandwich: { unit: 'piece', kcal: 140, portions: { child: 1, teen: 1, adult: 1, senior: 1 }, benefit: 'vegetables', group: 'vegetarian', meals: ['evening'] },
  eggSandwich: { unit: 'piece', kcal: 180, portions: { child: 1, teen: 1, adult: 1, senior: 1 }, benefit: 'eggs', group: 'egg', meals: ['evening'] },
  homemadePopcorn: { unit: 'cup', kcal: 30, portions: { child: 2, teen: 3, adult: 2, senior: 2 }, benefit: 'snacks', group: 'vegetarian', meals: ['evening'] },
  potatoCutlets: { unit: 'piece', kcal: 80, portions: { child: 1, teen: 2, adult: 2, senior: 1 }, benefit: 'snacks', group: 'vegetarian', meals: ['evening'] },
  vegetableRolls: { unit: 'piece', kcal: 120, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'vegetables', group: 'vegetarian', meals: ['evening'] },
  peanutChikki: { unit: 'piece', kcal: 80, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'nutsSeeds', group: 'vegetarian', meals: ['evening'] },
  sproutsChaat: { unit: 'cup', kcal: 120, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.5 }, benefit: 'protein', group: 'vegetarian', meals: ['evening'] },
  bananaPancakes: { unit: 'piece', kcal: 110, portions: { child: 1, teen: 2, adult: 1, senior: 1 }, benefit: 'grains', group: 'vegetarian', meals: ['breakfast', 'evening'] },
  tea: { unit: 'cup', kcal: 40, portions: { child: 1, teen: 1, adult: 1, senior: 1 }, benefit: 'drinks', group: 'vegetarian', meals: ['evening'] },
  khichdi: { unit: 'cup', kcal: 180, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.75 }, benefit: 'grains', group: 'vegetarian', meals: ['lunch', 'dinner'] },
  sambar: { unit: 'cup', kcal: 100, portions: { child: 0.5, teen: 1, adult: 1, senior: 0.75 }, benefit: 'protein', group: 'vegetarian', meals: ['breakfast', 'lunch'] },
  vegetableCurry: { unit: 'cup', kcal: 80, portions: { child: 0.5, teen: 1, adult: 0.5, senior: 0.5 }, benefit: 'vegetables', group: 'vegetarian', meals: ['lunch', 'dinner'] },
};

const PLURAL_UNITS = {
  piece: 'pieces',
  mediumPiece: 'mediumPieces',
  cup: 'cups',
  cookedCup: 'cookedCups',
};

/** Approximate kcal for one food at one exact age band, rounded to 5 kcal. */
export function estimateKcal(foodId, band) {
  const meta = FOOD_META[foodId];
  if (!meta || !band) return 0;
  const amount = meta.portions[band] ?? meta.portions.adult;
  return Math.max(0, Math.round((amount * meta.kcal) / 5) * 5);
}

/** Amount + unit key + kcal. The UI translates the unit key with {{amount}}. */
export function getPortion(foodId, band) {
  const meta = FOOD_META[foodId];
  if (!meta || !band) return null;
  const amount = meta.portions[band] ?? meta.portions.adult;
  const unitKey = Number(amount) !== 1 && PLURAL_UNITS[meta.unit] ? PLURAL_UNITS[meta.unit] : meta.unit;
  return { amount, unitKey, kcal: estimateKcal(foodId, band) };
}

export function getFoodTiming(foodId) {
  return FOOD_META[foodId]?.meals || [];
}

export function allowsFood(foodId, styleId) {
  const group = FOOD_META[foodId]?.group;
  if (group === 'nonVegetarian') return styleId === 'nonVegetarian';
  if (group === 'egg') return styleId === 'eggetarian' || styleId === 'nonVegetarian';
  return true;
}

/* -------------------------------------------------------------------------- */
/*  Seven-slot meal plan and daily estimate                                   */
/* -------------------------------------------------------------------------- */

export const MEAL_PLAN = {
  earlyMorning: {
    vegetarian: ['milk', 'banana', 'nuts'],
    nonVegetarian: ['milk', 'boiledEgg', 'nuts'],
    eggetarian: ['milk', 'boiledEgg', 'banana'],
  },
  breakfast: {
    vegetarian: ['idli', 'sambar', 'milk'],
    nonVegetarian: ['omelette', 'chapati', 'milk'],
    eggetarian: ['idli', 'omelette', 'milk'],
  },
  midMorning: {
    vegetarian: ['fruits', 'curd', 'sprouts'],
    nonVegetarian: ['boiledEgg', 'fruits', 'buttermilk'],
    eggetarian: ['boiledEgg', 'fruits', 'curd'],
  },
  lunch: {
    vegetarian: ['rice', 'dal', 'vegetableCurry'],
    nonVegetarian: ['rice', 'chickenCurry', 'dal'],
    eggetarian: ['rice', 'dal', 'eggCurry'],
  },
  evening: {
    vegetarian: ['vegetableSandwich', 'fruitSalad', 'tea'],
    nonVegetarian: ['eggSandwich', 'sweetCorn', 'tea'],
    eggetarian: ['eggSandwich', 'fruitSalad', 'tea'],
  },
  dinner: {
    vegetarian: ['chapati', 'dal', 'vegetables'],
    nonVegetarian: ['fish', 'rice', 'vegetables'],
    eggetarian: ['paneer', 'chapati', 'dal'],
  },
  bedtime: {
    vegetarian: ['milk', 'nuts'],
    nonVegetarian: ['milk', 'nuts'],
    eggetarian: ['milk', 'nuts'],
  },
};

export function getMealItems(mealId, styleId, band) {
  const ids = MEAL_PLAN[mealId]?.[styleId] || MEAL_PLAN[mealId]?.vegetarian || [];
  return ids
    .filter((id) => allowsFood(id, styleId))
    .map((id) => ({ id, portion: getPortion(id, band), timing: getFoodTiming(id) }))
    .filter((item) => item.portion);
}

export function getDailyPlan(styleId, band) {
  const meals = MEAL_SCHEDULE.map((meal) => {
    const items = getMealItems(meal.id, styleId, band);
    return { ...meal, items, total: items.reduce((sum, item) => sum + item.portion.kcal, 0) };
  });
  return { meals, total: meals.reduce((sum, meal) => sum + meal.total, 0) };
}

/* -------------------------------------------------------------------------- */
/*  Food library and sector-specific portions                                 */
/* -------------------------------------------------------------------------- */

// The food groups named in the requirement, shown as portion cards.
export const CORE_FOODS = [
  'fruits', 'vegetables', 'leafyVegetables', 'rice', 'chapati', 'dal', 'pulses',
  'milk', 'curd', 'nuts', 'seeds', 'boiledEgg', 'omelette', 'chickenCurry',
  'chickenSoup', 'fish',
];

export function getCoreFoods(styleId, band) {
  return CORE_FOODS.filter((id) => allowsFood(id, styleId))
    .map((id) => ({ id, portion: getPortion(id, band), timing: getFoodTiming(id) }))
    .filter((item) => item.portion);
}

// Only existing sector ids are used. No condition is inferred from answers.
export const SECTOR_PORTIONS = {
  deficiencies: ['fruits', 'vegetables', 'leafyVegetables', 'dal', 'milk', 'nuts'],
  dehydration: ['buttermilk', 'curd', 'fruits', 'vegetables'],
  malnutrition: ['rice', 'dal', 'paneer', 'milk', 'banana', 'nuts'],
  bloodPressure: ['fruits', 'leafyVegetables', 'dal', 'curd', 'seeds'],
  diabetes: ['chapati', 'dal', 'leafyVegetables', 'vegetables', 'paneer'],
  anaemia: ['leafyVegetables', 'dal', 'pulses', 'fruits', 'paneer'],
};

export function getSectorFoods(sectorId, styleId, band) {
  return (SECTOR_PORTIONS[sectorId] || [])
    .filter((id) => allowsFood(id, styleId))
    .map((id) => ({ id, portion: getPortion(id, band), timing: getFoodTiming(id) }))
    .filter((item) => item.portion);
}

/* -------------------------------------------------------------------------- */
/*  Local images with a guaranteed local fallback                             */
/* -------------------------------------------------------------------------- */

export const FOOD_IMAGES = {
  idli: photo('1631452180519-c014fe946bc7'),
  dosa: photo('1626082927389-6cd097cdc6ec'),
  upma: photo('1512058564366-18510be2db19'),
  poha: photo('1482049016688-2d3e1b311543'),
  chapati: photo('1601050690597-df0568f70950'),
  rice: photo('1512058564366-18510be2db19'),
  dal: photo('1608039755401-742074f0548d'),
  vegetables: photo('1546069901-ba9599a7e63c'),
  fruits: photo('1490645935967-10de6ba17061'),
  milk: photo('1550583724-b2692b85b150'),
  curd: photo('1488477181946-6428a0291777'),
  nuts: photo('1599599810769-bcde5a160d32'),
  seeds: photo('1535958636474-b021ee887b13'),
  paneer: photo('1623785335142-0917bb837d24'),
  pulses: photo('1615485500704-8e990f9900f7'),
  leafyVegetables: photo('1540420773420-3366772f4999'),
  banana: photo('1571771894821-ce9b6c11b08e'),
  sprouts: photo('1512621776951-a57141f2eefd'),
  buttermilk: photo('1550583724-b2692b85b150'),
  boiledEgg: photo('1582722872445-44dc5f7e3c8f'),
  omelette: photo('1525351484163-7529414344d8'),
  eggCurry: photo('1606787366850-de6330128bfc'),
  chickenCurry: photo('1603894584373-5ac82b2ae398'),
  chickenSoup: photo('1547592180-85f173990554'),
  fish: photo('1519708227418-c8fd9a32b7a2'),
  sweetCorn: photo('1551754655-cd27e38d2076'),
  fruitSalad: photo('1490645935967-10de6ba17061'),
  vegetableSandwich: photo('1525351484163-7529414344d8'),
  eggSandwich: photo('1533089860892-a7c6f0a88666'),
  homemadePopcorn: photo('1611080626919-7cf5a9dbab5b'),
  potatoCutlets: photo('1590080875515-8a3a8dc5735e'),
  vegetableRolls: photo('1546069901-ba9599a7e63c'),
  peanutChikki: photo('1608039829572-78524f79c4c7'),
  sproutsChaat: photo('1512621776951-a57141f2eefd'),
  bananaPancakes: photo('1567620905732-2d1ec7ab7445'),
  tea: photo('1541167760496-1628856ab772'),
  khichdi: photo('1601050690597-df0568f70950'),
  sambar: photo('1606491956689-2ea866880c84'),
  vegetableCurry: photo('1601050690223-1195167554da'),
};

export function getFoodImage(foodId) {
  return FOOD_IMAGES[foodId] || FOOD_FALLBACK;
}
