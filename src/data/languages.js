export const LANGUAGES = [
  { code: 'en', label: 'English', dir: 'ltr', font: 'sans' },
  { code: 'te', label: 'తెలుగు', dir: 'ltr', font: 'telugu' },
  { code: 'kn', label: 'ಕನ್ನಡ', dir: 'ltr', font: 'kannada' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr', font: 'hindi' },
  { code: 'ur', label: 'اردو', dir: 'rtl', font: 'urdu' },
];

export const DEFAULT_LANGUAGE = 'en';

export function getLanguageMeta(code) {
  return LANGUAGES.find((item) => item.code === code) || LANGUAGES[0];
}
