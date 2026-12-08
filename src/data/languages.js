export const LANGUAGES = [
  { code: 'en', label: 'English', nativeName: 'English', dir: 'ltr', font: 'sans', speech: 'en-IN', tts: 'en-IN' },
  { code: 'te', label: 'Telugu', nativeName: 'తెలుగు', dir: 'ltr', font: 'telugu', speech: 'te-IN', tts: 'te-IN' },
  { code: 'kn', label: 'Kannada', nativeName: 'ಕನ್ನಡ', dir: 'ltr', font: 'kannada', speech: 'kn-IN', tts: 'kn-IN' },
  { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr', font: 'hindi', speech: 'hi-IN', tts: 'hi-IN' },
  { code: 'ta', label: 'Tamil', nativeName: 'தமிழ்', dir: 'ltr', font: 'tamil', speech: 'ta-IN', tts: 'ta-IN' },
  { code: 'ur', label: 'Urdu', nativeName: 'اردو', dir: 'rtl', font: 'urdu', speech: 'ur-PK', tts: 'ur-PK' },
  { code: 'ml', label: 'Malayalam', nativeName: 'മലയാളം', dir: 'ltr', font: 'malayalam', speech: 'ml-IN', tts: 'ml-IN' },
];

export const DEFAULT_LANGUAGE = 'en';

export function getLanguageMeta(code) {
  return LANGUAGES.find((item) => item.code === code) || LANGUAGES[0];
}

export function getSpeechLocale(code) {
  return getLanguageMeta(code).speech || 'en-IN';
}

export function getTtsLocale(code) {
  return getLanguageMeta(code).tts || 'en-IN';
}
