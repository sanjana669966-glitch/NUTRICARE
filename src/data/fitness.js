/*
 * Deterministic fitness data and calculators for NUTRICARE.
 * - Calories = MET * 3.5 * Weight (kg) / 200 * Duration (minutes), the standard
 *   MET-based estimate using the Compendium of Physical Activities values.
 * - Nutrition values are approximate common reference values (USDA / Indian food
 *   composition tables). They are estimates, not medical prescriptions.
 * - All user-visible labels, instructions, benefits and precautions are looked up
 *   from fitness.* in the seven translation files.
 */

export const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

export const ACTIVITY_LEVELS = [
  { id: 'sedentary', factor: 1.2, labelKey: 'fitness.levelSedentary' },
  { id: 'light', factor: 1.375, labelKey: 'fitness.levelLight' },
  { id: 'moderate', factor: 1.55, labelKey: 'fitness.levelModerate' },
  { id: 'active', factor: 1.725, labelKey: 'fitness.levelActive' },
];

export const GOALS = [
  { id: 'maintain', labelKey: 'fitness.goalMaintain', delta: 0 },
  { id: 'lose', labelKey: 'fitness.goalLose', delta: -350 },
  { id: 'gain', labelKey: 'fitness.goalGain', delta: 300 },
  { id: 'fitness', labelKey: 'fitness.goalFitness', delta: 0 },
];

export const FOOD_PREFERENCE_OPTIONS = [
  { id: 'veg', labelKey: 'fitness.veg' },
  { id: 'egg', labelKey: 'fitness.egg' },
  { id: 'nonveg', labelKey: 'fitness.nonveg' },
];

export const MUSCLE_GROUPS = [
  'chest', 'shoulders', 'back', 'arms', 'core', 'glutes',
  'quads', 'hamstrings', 'calves', 'legs', 'hips', 'fullBody',
];

export function calcBMI(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!(w > 0) || !(h > 0)) return null;
  return w / (h * h);
}

export function bmiCategory(bmi) {
  if (bmi == null) return null;
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

export function calcBMR({ gender, weightKg, heightCm, age }) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  const a = Number(age);
  if (!(w > 0) || !(h > 0) || !(a > 0)) return null;
  // Mifflin-St Jeor equation. When gender is not supplied, use the midpoint of
  // the male (+5) and female (-161) constants rather than assuming a gender.
  const g = String(gender || '').toLowerCase();
  const constant = g === 'male' ? 5 : g === 'female' ? -161 : -78;
  return 10 * w + 6.25 * h - 5 * a + constant;
}

export function calcTDEE(bmr, activityId) {
  if (!(bmr > 0)) return null;
  const level = ACTIVITY_LEVELS.find((l) => l.id === activityId) || ACTIVITY_LEVELS[1];
  return bmr * level.factor;
}

export function calcTargetCalories(tdee, goalId) {
  if (!(tdee > 0)) return null;
  const goal = GOALS.find((g) => g.id === goalId) || GOALS[0];
  return Math.max(1200, Math.round(tdee + goal.delta));
}

export function calcCaloriesBurned(met, weightKg, durationMinutes) {
  const w = Number(weightKg);
  const mins = Number(durationMinutes);
  if (!(met > 0) || !(w > 0) || !(mins > 0)) return null;
  // Calories = MET * 3.5 * Weight (kg) / 200 * Duration (minutes)
  return (met * 3.5 * w / 200) * mins;
}

export function macroTargets(calories, goalId) {
  const c = Number(calories);
  if (!(c > 0)) return null;
  const split = goalId === 'gain'
    ? { protein: 0.22, carbs: 0.50, fat: 0.28 }
    : goalId === 'lose'
      ? { protein: 0.30, carbs: 0.40, fat: 0.30 }
      : { protein: 0.20, carbs: 0.50, fat: 0.30 };
  return {
    proteinG: Math.round((c * split.protein) / 4),
    carbsG: Math.round((c * split.carbs) / 4),
    fatG: Math.round((c * split.fat) / 9),
  };
}

export function hydrationLiters(weightKg, activityMinutes = 0) {
  const w = Number(weightKg);
  if (!(w > 0)) return null;
  const base = w * 0.033;
  const extra = Math.max(0, Number(activityMinutes) || 0) / 30 * 0.35;
  return base + extra;
}

function item(id, met, durationMin, durationMax, level, category, options = {}) {
  return {
    id, met, durationMin, durationMax, level, category,
    intensity: options.intensity || (met < 3 ? 'light' : met < 6 ? 'moderate' : 'vigorous'),
    contraindications: options.contraindications || ['fitness.precMedical'],
    ...options,
  };
}

// Verified Unsplash yoga photographs; SmartImage falls back to IMAGES.yogaFallback
// when a photo cannot be loaded (for example offline).
const YOGA_IMAGES = {
  easy_pose: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&q=80',
  neck_rolls: 'https://images.unsplash.com/photo-1593811167562-9cef47bfc4d7?w=800&q=80',
  shoulder_rolls: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&q=80',
  cat_cow: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&q=80',
  mountain_pose: 'https://images.unsplash.com/photo-1599901860904-17e6ed7083a0?w=800&q=80',
  child_pose: 'https://images.unsplash.com/photo-1552196563-55cd4e45efb3?w=800&q=80',
  corpse_pose: 'https://images.unsplash.com/photo-1599447421416-3414500d18a5?w=800&q=80',
  downward_dog: 'https://images.unsplash.com/photo-1575052814086-f385e2e2ad1b?w=800&q=80',
  warrior_1: 'https://images.unsplash.com/photo-1603988363607-e1e4a66962c6?w=800&q=80',
  warrior_2: 'https://images.unsplash.com/photo-1616699002805-0741e1e4a9c5?w=800&q=80',
  tree_pose: 'https://images.unsplash.com/photo-1593811167562-9cef47bfc4d7?w=800&q=80',
  bridge_pose: 'https://images.unsplash.com/photo-1518310383802-640c2de311b2?w=800&q=80',
  cobra_pose: 'https://images.unsplash.com/photo-1588286840104-8957b019727f?w=800&q=80',
  surya_namaskar: 'https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=800&q=80',
  plank_pose: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=800&q=80',
  boat_pose: 'https://images.unsplash.com/photo-1550345332-09e3ac987658?w=800&q=80',
  camel_pose: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&q=80',
};

export const YOGA = [
  item('easy_pose', 2.0, 5, 10, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.easy_pose }),
  item('neck_rolls', 2.0, 3, 5, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.neck_rolls }),
  item('shoulder_rolls', 2.3, 3, 5, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.shoulder_rolls }),
  item('cat_cow', 2.5, 5, 8, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.cat_cow }),
  item('mountain_pose', 2.0, 2, 5, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.mountain_pose }),
  item('child_pose', 2.0, 3, 5, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.child_pose }),
  item('corpse_pose', 1.3, 5, 10, 'basic', 'yoga', { intensity: 'light', image: YOGA_IMAGES.corpse_pose }),
  item('downward_dog', 3.3, 3, 7, 'intermediate', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.downward_dog }),
  item('warrior_1', 3.0, 5, 8, 'intermediate', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.warrior_1 }),
  item('warrior_2', 3.2, 5, 8, 'intermediate', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.warrior_2 }),
  item('tree_pose', 2.5, 3, 6, 'intermediate', 'yoga', { intensity: 'light', image: YOGA_IMAGES.tree_pose }),
  item('bridge_pose', 3.0, 4, 8, 'intermediate', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.bridge_pose }),
  item('cobra_pose', 2.8, 3, 6, 'intermediate', 'yoga', { intensity: 'light', image: YOGA_IMAGES.cobra_pose }),
  item('surya_namaskar', 5.5, 10, 20, 'advanced', 'yoga', { intensity: 'vigorous', image: YOGA_IMAGES.surya_namaskar }),
  item('plank_pose', 4.0, 1, 3, 'advanced', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.plank_pose }),
  item('boat_pose', 4.0, 2, 5, 'advanced', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.boat_pose }),
  item('camel_pose', 3.5, 2, 4, 'advanced', 'yoga', { intensity: 'moderate', image: YOGA_IMAGES.camel_pose }),
];

// Exercise items include muscles involved, sets, repetitions and rest guidance.
// Sets/reps/rest are general beginner-to-intermediate starting points.
export const EXERCISES = [
  // Beginner
  item('walking_easy', 3.0, 15, 30, 'basic', 'exercise', { group: 'beginner', intensity: 'light', muscles: ['legs', 'glutes', 'core'], sets: '1', reps: '15-20 min', restSec: 0 }),
  item('march_in_place', 3.5, 5, 10, 'basic', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['legs', 'calves', 'core'], sets: '2', reps: '30 sec', restSec: 30 }),
  item('wall_pushups', 3.5, 5, 10, 'basic', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['chest', 'arms', 'shoulders'], sets: '2', reps: '10-12', restSec: 45 }),
  item('chair_squats', 3.8, 5, 10, 'basic', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['quads', 'glutes', 'hamstrings'], sets: '2', reps: '10-12', restSec: 45 }),
  item('seated_knee_raises', 3.0, 5, 10, 'basic', 'exercise', { group: 'beginner', intensity: 'light', muscles: ['core', 'quads'], sets: '2', reps: '10-15', restSec: 30 }),
  item('step_ups', 4.5, 8, 15, 'medium', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['quads', 'glutes', 'calves'], sets: '2', reps: '10 each leg', restSec: 45 }),
  item('glute_bridge', 3.5, 8, 12, 'medium', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['glutes', 'hamstrings', 'core'], sets: '2', reps: '12-15', restSec: 45 }),
  item('bodyweight_squats', 5.0, 8, 15, 'medium', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['quads', 'glutes', 'core'], sets: '3', reps: '12-15', restSec: 60 }),
  item('knee_pushups', 4.0, 5, 12, 'medium', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['chest', 'arms', 'core'], sets: '2', reps: '8-12', restSec: 45 }),
  item('lunges', 5.0, 8, 12, 'advanced', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['quads', 'glutes', 'hamstrings'], sets: '2', reps: '8 each leg', restSec: 60 }),
  item('plank_hold', 4.0, 2, 5, 'advanced', 'exercise', { group: 'beginner', intensity: 'moderate', muscles: ['core', 'shoulders'], sets: '2', reps: '20-30 sec', restSec: 45 }),
  item('mountain_climbers', 8.0, 5, 10, 'advanced', 'exercise', { group: 'beginner', intensity: 'vigorous', muscles: ['core', 'shoulders', 'legs'], sets: '2', reps: '20-30 sec', restSec: 45 }),
  // Gym-trained
  item('treadmill_walk', 4.3, 15, 30, 'basic', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['legs', 'glutes', 'calves'], sets: '1', reps: '15-30 min', restSec: 0 }),
  item('stationary_bike', 5.5, 15, 30, 'basic', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['quads', 'hamstrings', 'calves'], sets: '1', reps: '15-30 min', restSec: 0 }),
  item('lat_pulldown', 3.8, 10, 20, 'basic', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['back', 'arms'], sets: '3', reps: '10-12', restSec: 60 }),
  item('seated_row', 4.0, 10, 20, 'basic', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['back', 'arms', 'shoulders'], sets: '3', reps: '10-12', restSec: 60 }),
  item('leg_press', 4.5, 10, 20, 'medium', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['quads', 'glutes', 'hamstrings'], sets: '3', reps: '10-12', restSec: 75 }),
  item('chest_press', 4.5, 10, 20, 'medium', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['chest', 'shoulders', 'arms'], sets: '3', reps: '8-12', restSec: 75 }),
  item('dumbbell_squats', 5.5, 10, 20, 'medium', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['quads', 'glutes', 'core'], sets: '3', reps: '10-12', restSec: 75 }),
  item('shoulder_press', 4.5, 8, 15, 'medium', 'exercise', { group: 'gym', intensity: 'moderate', muscles: ['shoulders', 'arms'], sets: '3', reps: '8-12', restSec: 60 }),
  item('deadlift_light', 6.0, 10, 20, 'advanced', 'exercise', { group: 'gym', intensity: 'vigorous', muscles: ['back', 'glutes', 'hamstrings', 'core'], sets: '3', reps: '6-8', restSec: 90 }),
  item('weighted_lunges', 6.0, 10, 20, 'advanced', 'exercise', { group: 'gym', intensity: 'vigorous', muscles: ['quads', 'glutes', 'hamstrings'], sets: '3', reps: '8 each leg', restSec: 90 }),
  item('hiit_circuit', 8.0, 15, 25, 'advanced', 'exercise', { group: 'gym', intensity: 'vigorous', muscles: ['fullBody'], sets: '3-4', reps: '30 sec work', restSec: 30 }),
];

export const OTHER_ACTIVITIES = [
  item('walking', 3.5, 20, 45, 'basic', 'other', { intensity: 'light' }),
  item('brisk_walking', 4.8, 20, 40, 'basic', 'other', { intensity: 'moderate' }),
  item('jogging', 7.0, 15, 30, 'basic', 'other', { intensity: 'vigorous' }),
  item('running', 9.8, 15, 30, 'basic', 'other', { intensity: 'vigorous' }),
  item('cycling', 6.8, 20, 45, 'basic', 'other', { intensity: 'moderate' }),
  item('skipping', 11.0, 5, 15, 'basic', 'other', { intensity: 'vigorous' }),
  item('dancing', 5.5, 20, 45, 'basic', 'other', { intensity: 'moderate' }),
  item('stretching', 2.3, 10, 20, 'basic', 'other', { intensity: 'light' }),
  item('household_work', 3.3, 20, 45, 'basic', 'other', { intensity: 'light' }),
  item('gardening', 4.0, 20, 45, 'basic', 'other', { intensity: 'moderate' }),
  item('stair_climbing', 8.8, 10, 20, 'basic', 'other', { intensity: 'vigorous' }),
];

// Post-workout nutrition options by diet preference.
// Nutrition values are approximate common reference values.
export const POST_WORKOUT = {
  veg: [
    { id: 'milk_banana', nameKey: 'fitness.foodMilkBanana', quantity: '1 banana (100 g) + milk (200 ml)', calories: 210, protein: 9, carbs: 34, fat: 4, noteKey: 'fitness.noteMilkBanana' },
    { id: 'curd_fruit', nameKey: 'fitness.foodCurdFruit', quantity: 'Curd (150 g) + fruit (100 g)', calories: 170, protein: 8, carbs: 24, fat: 4, noteKey: 'fitness.noteCurdFruit' },
    { id: 'paneer_roti', nameKey: 'fitness.foodPaneerRoti', quantity: 'Paneer (50 g) + 1 roti (40 g atta)', calories: 260, protein: 14, carbs: 28, fat: 10, noteKey: 'fitness.notePaneerRoti' },
    { id: 'dal_rice', nameKey: 'fitness.foodDalRice', quantity: 'Cooked dal (150 g) + rice (150 g)', calories: 320, protein: 13, carbs: 58, fat: 4, noteKey: 'fitness.noteDalRice' },
    { id: 'nuts_dates', nameKey: 'fitness.foodNutsDates', quantity: 'Mixed nuts (20 g) + dates (2 pieces, 20 g)', calories: 170, protein: 4, carbs: 18, fat: 9, noteKey: 'fitness.noteNutsDates' },
    { id: 'buttermilk', nameKey: 'fitness.foodButtermilk', quantity: 'Buttermilk (250 ml) + roasted chana (20 g)', calories: 120, protein: 7, carbs: 14, fat: 3, noteKey: 'fitness.noteButtermilk' },
  ],
  egg: [
    { id: 'boiled_eggs', nameKey: 'fitness.foodBoiledEggs', quantity: '2 boiled eggs (100 g) + 1 fruit (100 g)', calories: 210, protein: 14, carbs: 15, fat: 11, noteKey: 'fitness.noteBoiledEggs' },
    { id: 'egg_sandwich', nameKey: 'fitness.foodEggSandwich', quantity: '2 egg slices + whole-grain bread (2 slices, 60 g)', calories: 300, protein: 16, carbs: 34, fat: 11, noteKey: 'fitness.noteEggSandwich' },
    { id: 'milk_banana', nameKey: 'fitness.foodMilkBanana', quantity: '1 banana (100 g) + milk (200 ml)', calories: 210, protein: 9, carbs: 34, fat: 4, noteKey: 'fitness.noteMilkBanana' },
    { id: 'curd_fruit', nameKey: 'fitness.foodCurdFruit', quantity: 'Curd (150 g) + fruit (100 g)', calories: 170, protein: 8, carbs: 24, fat: 4, noteKey: 'fitness.noteCurdFruit' },
  ],
  nonveg: [
    { id: 'chicken_rice', nameKey: 'fitness.foodChickenRice', quantity: 'Grilled chicken (100 g) + rice (150 g)', calories: 360, protein: 32, carbs: 42, fat: 7, noteKey: 'fitness.noteChickenRice' },
    { id: 'egg_curry_roti', nameKey: 'fitness.foodEggCurryRoti', quantity: 'Egg curry (1 egg) + 2 rotis (80 g atta)', calories: 340, protein: 16, carbs: 45, fat: 11, noteKey: 'fitness.noteEggCurryRoti' },
    { id: 'fish_meal', nameKey: 'fitness.foodFishMeal', quantity: 'Fish (100 g) + vegetables (150 g) + rice (100 g)', calories: 330, protein: 28, carbs: 35, fat: 8, noteKey: 'fitness.noteFishMeal' },
    { id: 'milk_banana', nameKey: 'fitness.foodMilkBanana', quantity: '1 banana (100 g) + milk (200 ml)', calories: 210, protein: 9, carbs: 34, fat: 4, noteKey: 'fitness.noteMilkBanana' },
  ],
};

export function getPostWorkoutFoods(dietPreference) {
  const pref = String(dietPreference || '').toLowerCase();
  if (pref.includes('egg') && !pref.includes('non')) return POST_WORKOUT.egg;
  if (pref.includes('non') || pref.includes('chicken') || pref.includes('fish') || pref.includes('meat')) return POST_WORKOUT.nonveg;
  return POST_WORKOUT.veg;
}

/** Derive the post-workout diet from the existing dietary step (no re-asking). */
export function inferDietPreference({ dietPattern, foodPreferences } = {}) {
  const pattern = String(dietPattern || '').toLowerCase();
  const prefs = Array.isArray(foodPreferences) ? foodPreferences.map((p) => String(p).toLowerCase()) : [];
  if (pattern.includes('non') || prefs.some((p) => ['chicken', 'fish', 'meat', 'nonveg', 'non-veg'].some((k) => p.includes(k)))) {
    return 'nonveg';
  }
  if (pattern.includes('egg') || prefs.some((p) => p === 'egg' || p === 'eggs')) {
    return 'egg';
  }
  return 'veg';
}

export function suggestDailyPlan({ goalId, activityLevelId, age }) {
  const ageNum = Number(age) || 25;
  const lowImpact = ageNum >= 55 || (ageNum > 0 && ageNum < 18);
  if (goalId === 'lose') {
    return lowImpact
      ? ['walking', 'stretching', 'chair_squats', 'cat_cow']
      : ['brisk_walking', 'bodyweight_squats', 'mountain_climbers', 'surya_namaskar'];
  }
  if (goalId === 'gain') {
    return lowImpact
      ? ['walking_easy', 'wall_pushups', 'glute_bridge', 'tree_pose']
      : ['dumbbell_squats', 'chest_press', 'leg_press', 'plank_hold'];
  }
  if (goalId === 'fitness') {
    return lowImpact
      ? ['walking', 'stretching', 'easy_pose', 'shoulder_rolls']
      : ['cycling', 'jogging', 'surya_namaskar', 'plank_pose'];
  }
  // maintain
  return lowImpact
    ? ['walking', 'stretching', 'cat_cow', 'chair_squats']
    : ['walking', 'bodyweight_squats', 'downward_dog', 'cycling'];
}
