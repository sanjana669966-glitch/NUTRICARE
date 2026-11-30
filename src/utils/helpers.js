import { getSector, SECTORS } from '../data/sectors';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function formatDate(value, language = 'en') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(language === 'en' ? 'en-IN' : language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function splitItems(value) {
  if (Array.isArray(value)) return value;
  return String(value || '')
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildUnderstanding(t, sectorId) {
  const sector = getSector(sectorId);
  if (!sector) return {};
  return {
    meaning: t(`sector.${sectorId}.definition`),
    symptoms: t(`sector.${sectorId}.symptoms`),
    effects: t(`sector.${sectorId}.effects`),
    risks: t(`sector.${sectorId}.complications`),
    prevention: t(`sector.${sectorId}.prevention`),
    consult: t(`sector.${sectorId}.doctorWhen`),
    foodAdvice: t(`sector.${sectorId}.foodAdvice`),
  };
}

export function buildDietPlan(t, sectorId) {
  const sector = getSector(sectorId);
  if (!sector) return {};
  return {
    morning: splitItems(t(`sector.${sectorId}.diet.morning`)),
    lunch: splitItems(t(`sector.${sectorId}.diet.lunch`)),
    evening: splitItems(t(`sector.${sectorId}.diet.evening`)),
    night: splitItems(t(`sector.${sectorId}.diet.night`)),
  };
}

export function buildDoctorGuidance(t, sectorId) {
  const sector = getSector(sectorId);
  if (!sector) return {};
  return {
    why: t(`sector.${sectorId}.doctor.why`),
    specialists: t(`sector.${sectorId}.doctor.specialists`),
    tests: t(`sector.${sectorId}.doctor.tests`),
    prepare: t(`sector.${sectorId}.doctor.prepare`),
  };
}

/** Flags concerning answers for a safety banner. Never assigns severity or diagnosis. */
export function findUrgentFlags(sectorId, answers, additionalSymptoms = '') {
  const sector = getSector(sectorId);
  const flags = [];
  if (!sector) return flags;
  (sector.urgentQuestions || []).forEach((questionKey) => {
    if (answers?.[questionKey] === 'yes') flags.push(questionKey);
  });
  const urgentWords = [
    'chest pain', 'breathless', 'fainting', 'confusion', 'severe bleeding',
    'सेने में दर्द', 'सांस', 'बेहोश', 'भ्रम',
    'सीने में दर्द', 'سینے', 'سانس', 'بے ہوش', 'الجھن',
    'గొంతు', 'ఛాతీ', 'శ్వాస', 'స్పృహ',
    'ಎದೆ', 'ಉಸಿರು', 'ಪ್ರಜ್ಞೆ',
  ];
  const text = String(additionalSymptoms || '').toLowerCase();
  if (urgentWords.some((word) => text.includes(word.toLowerCase()))) flags.push('additional');
  return flags;
}

export function sectorTitle(t, id) {
  return t(`sector.${id}.title`);
}

export function allSectorTitles(t) {
  return SECTORS.map((sector) => ({ id: sector.id, title: sectorTitle(t, sector.id) }));
}
