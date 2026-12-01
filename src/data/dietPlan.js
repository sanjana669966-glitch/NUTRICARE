import foodFallback from '../assets/food-fallback.svg';

/*
 * Step 5 only. This module holds identifiers, timings, images and structure.
 * Every user-visible word is looked up from suggestions.enhanced.* in the
 * translation files, so all five languages stay in sync.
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
    picks: { child: 'milk', adult: 'nuts', senior: 'milk' },
  },
  {
    id: 'breakfast',
    time: '8:00–8:30 AM',
    icon: 'Sun',
    color: 'bg-orange-50 text-orange-700',
    options: {
      vegetarian: ['idli', 'dosa', 'upma', 'poha'],
      nonVegetarian: ['omelette', 'chapati', 'vegetables', 'milk'],
      eggetarian: ['idli', 'omelette', 'poha', 'milk'],
    },
    picks: { child: 'idli', adult: 'poha', senior: 'idli' },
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
    picks: { child: 'fruits', adult: 'buttermilk', senior: 'curd' },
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
    picks: { child: 'rice', adult: 'dal', senior: 'khichdi' },
  },
  {
    id: 'evening',
    time: '4:00–5:00 PM',
    icon: 'Sunset',
    color: 'bg-amber-50 text-amber-700',
    options: {
      vegetarian: ['vegetableSandwich', 'sweetCorn', 'fruitSalad', 'tea'],
      nonVegetarian: ['eggSandwich', 'sweetCorn', 'fruitSalad'],
      eggetarian: ['eggSandwich', 'vegetableSandwich', 'fruitSalad'],
    },
    picks: { child: 'sweetCorn', adult: 'tea', senior: 'fruitSalad' },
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
    picks: { child: 'dal', adult: 'vegetables', senior: 'khichdi' },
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
    picks: { child: 'milk', adult: 'nuts', senior: 'milk' },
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

export const AGE_BANDS = [
  { id: 'child', icon: 'Baby', max: 17 },
  { id: 'adult', icon: 'User', max: 59 },
  { id: 'senior', icon: 'HeartHandshake', max: Infinity },
];

export function getAgeBand(age) {
  const value = Number(age);
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value <= 17) return 'child';
  if (value <= 59) return 'adult';
  return 'senior';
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
