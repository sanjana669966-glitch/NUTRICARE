import { SECTOR_IMAGES } from './images';

// All visible text lives in the translation JSON files. This file only holds
// identifiers, images and safety metadata (never medical conclusions).
export const SECTORS = [
  {
    id: 'deficiencies',
    color: 'emerald',
    image: SECTOR_IMAGES.deficiencies,
    accent: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    urgentQuestions: ['q5'],
  },
  {
    id: 'dehydration',
    color: 'sky',
    image: SECTOR_IMAGES.dehydration,
    accent: 'bg-sky-50 text-sky-700 ring-sky-100',
    urgentQuestions: ['q4', 'q7'],
  },
  {
    id: 'malnutrition',
    color: 'amber',
    image: SECTOR_IMAGES.malnutrition,
    accent: 'bg-amber-50 text-amber-700 ring-amber-100',
    urgentQuestions: ['q6'],
  },
  {
    id: 'bloodPressure',
    color: 'rose',
    image: SECTOR_IMAGES.bloodPressure,
    accent: 'bg-rose-50 text-rose-700 ring-rose-100',
    urgentQuestions: ['q6'],
  },
  {
    id: 'diabetes',
    color: 'violet',
    image: SECTOR_IMAGES.diabetes,
    accent: 'bg-violet-50 text-violet-700 ring-violet-100',
    urgentQuestions: ['q4'],
  },
  {
    id: 'anaemia',
    color: 'pink',
    image: SECTOR_IMAGES.anaemia,
    accent: 'bg-pink-50 text-pink-700 ring-pink-100',
    urgentQuestions: ['q3', 'q6'],
  },
];

export const SECTOR_IDS = SECTORS.map((sector) => sector.id);

export function getSector(id) {
  return SECTORS.find((sector) => sector.id === id) || null;
}

export function getQuestionKeys() {
  return Array.from({ length: 7 }, (_, index) => `q${index + 1}`);
}

// Scanner categories shown on the Scanner page. Text comes from translations.
export const SCANNER_TYPES = [
  { id: 'food', imageKey: 'packet', fallbackKey: 'scanFallback' },
  { id: 'medicine', imageKey: 'medicine', fallbackKey: 'scanFallback' },
  { id: 'xray', imageKey: 'xray', fallbackKey: 'scanFallback' },
  { id: 'blood', imageKey: 'lab', fallbackKey: 'scanFallback' },
  { id: 'urine', imageKey: 'lab', fallbackKey: 'scanFallback' },
  { id: 'other', imageKey: 'lab', fallbackKey: 'scanFallback' },
];

// X-ray types supported by the X-ray analysis flow. The selected/confirmed type
// is sent to the vision model so findings are relevant to the body part examined.
export const XRAY_TYPES = [
  'chest', 'hand', 'wrist', 'arm', 'leg', 'knee', 'foot', 'spine',
  'neck', 'shoulder', 'pelvis', 'skull', 'dental', 'other',
];

export const FOOD_PREFERENCE_KEYS = [
  { key: 'fruits', icon: 'Apple' },
  { key: 'vegetables', icon: 'Carrot' },
  { key: 'leafy', icon: 'Leaf' },
  { key: 'juices', icon: 'CupSoda' },
  { key: 'nuts', icon: 'Nut' },
  { key: 'protein', icon: 'Egg' },
  { key: 'dairy', icon: 'Milk' },
  { key: 'pulses', icon: 'Wheat' },
  { key: 'balanced', icon: 'UtensilsCrossed' },
];
