import { SECTORS } from '../data/sectors';

const LANG_NAME_TO_CODE = {
  english: 'en', telugu: 'te', kannada: 'kn', hindi: 'hi', tamil: 'ta', urdu: 'ur', malayalam: 'ml',
  'తెలుగు': 'te', 'ಕನ್ನಡ': 'kn', 'हिन्दी': 'hi', 'தமிழ்': 'ta', 'اردو': 'ur', 'മലയാളം': 'ml',
};

const COMMANDS = {
  next: ['next', 'next step', 'next question', 'next one', 'go to next', 'next page', 'continue', 'proceed', 'तस्वीर अगला', 'अगला', 'आगे', 'తరువాత', 'ముందుకు', 'ಮುಂದೆ', 'ಮುಂದಿನ', 'அடுத்து', 'அடுத்த படி', 'ಮುಂದಿನ ಹಂತ', 'അടുത്തത്', 'അടുത്ത ഘട്ടം', 'اگلا', 'آگے'],
  back: ['go back', 'back', 'previous', 'पीछे', 'वापस', 'వెనక్కి', 'వెనుకకు', 'ಹಿಂದೆ', 'ಹಿಂದಕ್ಕೆ', 'பின்', 'பின்னால்', 'തിരികെ', 'പിന്നോട്ട്', 'واپس', 'پیچھے'],
  repeat: ['repeat', 'explain again', 'again', 'say again', 'दोहर', 'फिर से', 'మళ్ళీ', 'మళ్లీ', 'ಮತ್ತೆ', 'மீண்டும்', 'വീണ്ടും', 'دوبارہ', 'پھر سے'],
  stop: ['stop', 'quiet', 'silence', 'रुको', 'बंद', 'చాలు', 'ఆపు', 'ನಿಲ್ಲಿಸಿ', 'ನಿಲ್ಲು', 'നിർത്തുക', 'نہیں بولیں', 'خاموش', 'روکو', 'بند'],
  pause: ['pause', 'pause voice', 'hold on', 'रोकें', 'ठहरो', 'విరామం', 'ವಿರಾಮ', 'இடைநிறுத்து', 'താൽക്കാലികമായി നിർത്തുക', 'روکیں'],
  resume: ['resume', 'resume voice', 'continue speaking', 'जारी रखें', 'बोलना जारी', 'మాట్లాడటం కొనసాగించు', 'ಮಾತನಾಡುವುದನ್ನು ಮುಂದುವರಿಸಿ', 'பேசுவதை தொடரவும்', 'പറയുന്നത് തുടരുക', 'بولنا جاری رکھیں'],
  slow: ['speak slowly', 'slowly', 'slow down', 'धीरे', 'నెమ్మదిగా', 'ನಿಧಾನವಾಗಿ', 'மெதுவாக', 'പതുക്കെ', 'آہستہ'],
  help: ['help', 'what can you do', 'how can you help', 'मदद', 'సహాయం', 'ಸಹಾಯ', 'உதவி', 'സഹായം', 'مدد'],
  skip: ['skip', 'छोड़', 'దాటవేయి', 'ಬಿಟ್ಟುಬಿಡಿ', 'தவிர்', 'ഒഴിവാക്കുക', 'چھوڑ'],
  yes: ['yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'haan', 'हां', 'हाँ', 'అవును', 'ಹೌದು', 'ஆம்', 'അതെ', 'ہاں', 'جی'],
  no: ['no', 'nope', 'not now', 'nah', 'नहीं', 'కాదు', 'లేదు', 'ಇಲ್ಲ', 'இல்லை', 'ഇല്ല', 'نہیں'],
  sometimes: ['sometimes', 'maybe', 'some times', 'कभी', 'कभी कभी', 'కొన్నిసార్లు', 'ಕೆಲವೊಮ್ಮೆ', 'சில நேரங்களில்', 'ചിലപ്പോൾ', 'کبھی کبھی'],
};

const HEALTH_KEYWORDS = {
  deficiencies: ['deficiency', 'deficiencies', 'nutrient', 'vitamin', 'mineral', 'iron deficiency', 'पोषण', 'कमी', 'పోషక', 'లోప', 'ಪೋಷಕಾಂಶ', 'ಕೊರತೆ', 'ஊட்டச்சத்து', 'குறைபாடு', 'പോഷക', 'കുറവ്', 'غذائی کمی', 'وٹامن'],
  dehydration: ['dehydration', 'water', 'hydration', 'thirsty', ' ors ', 'पानी', 'डिहाइड्र', 'పానీ', 'నీరు', 'ನೀರ', 'ನೀರಿನ ಕೊರತೆ', 'தண்ணீர்', 'நீரிழப்பு', 'വെള്ളം', 'നിർജലീകരണം', 'پانی', 'پانی کی کمی'],
  malnutrition: ['malnutrition', 'underweight', 'overweight', 'diet', 'balanced diet', 'कुपोषण', 'संतुलित', 'పోషకాహార లోపం', 'ಸಮತೋಲಿತ', 'ಅಪೌಷ್ಟಿಕತೆ', 'சத்துக்குறைவு', 'சமச்சீர்', 'അപോഷണം', 'غذائی قلت', 'متوازن'],
  bloodPressure: ['blood pressure', 'bp', 'hypertension', 'high bp', 'ब्लड प्रेशर', 'रक्तचाप', 'రక్తపోటు', 'ರಕ್ತದೊತ್ತಡ', 'இரத்த அழுத்தம்', 'രക്തസമ്മർദ്ദം', 'فشار خون', 'بلڈ پریشر'],
  diabetes: ['diabetes', 'sugar', 'blood sugar', 'glucose', 'मधुमेह', 'शुगर', 'డయాబెటిస్', 'చక్కెర', 'ಮಧುಮೇಹ', 'ಸಕ್ಕರೆ', 'நீரிழிவு', 'சர்க்கரை', 'പ്രമേഹം', 'പഞ്ചസാര', 'ذیابیطس', 'شوگر'],
  anaemia: ['anaemia', 'anemia', 'hemoglobin', 'haemoglobin', 'low hb', 'एनीमिया', 'हीमोग्लोबिन', 'రక్తహీనత', 'హీమోగ్లోబిన్', 'ರಕ್ತಹೀನತೆ', 'ಹಿಮೋಗ್ಲೋಬಿನ್', 'இரத்தசோகை', 'ஹீமோகுளோபின்', 'രക്തഹീനത', 'ഹീമോഗ്ലോബിൻ', 'خون کی کمی', 'ہیموگلوبن'],
};

function norm(text) {
  return ` ${String(text || '').toLowerCase().replace(/[?.,!]/g, ' ').replace(/\s+/g, ' ').trim()} `;
}

function includesAny(text, phrases) {
  const n = norm(text);
  return phrases.some((p) => {
    const needle = norm(p).trim();
    if (!needle) return false;
    // Use boundary matching for ascii phrases to avoid matching inside names.
    if (/^[a-z0-9 ]+$/.test(needle)) {
      const hay = ' ' + n.trim() + ' ';
      const ned = ' ' + needle + ' ';
      return hay.includes(ned) || hay.startsWith(ned.trimStart()) || hay.endsWith(ned.trimEnd());
    }
    return n.includes(needle);
  });
}

export function detectLanguageCommand(text) {
  const n = norm(text);
  const changeWords = ['change language', 'language to', 'भाषा', 'ഭാഷ', 'மொழி', 'ಭಾಷೆ', 'భాష', 'زبان'];
  const wantsChange = changeWords.some((w) => n.includes(w.toLowerCase()));
  if (!wantsChange) return null;
  for (const [name, code] of Object.entries(LANG_NAME_TO_CODE)) {
    if (n.includes(` ${name.toLowerCase()} `) || n.includes(name.toLowerCase())) return code;
  }
  return 'unknown';
}

export function parseIntent(text) {
  const raw = String(text || '').trim();
  const n = norm(raw);
  if (!n.trim()) return { type: 'empty' };

  const lang = detectLanguageCommand(raw);
  if (lang) return { type: 'change_language', language: lang };

  // field change intents
  if (/(change|edit|update|fix|correct).*(name)|नाम|పేరు|ಹೆಸರು|பெயர்|പേര്|نام/.test(n) && /(change|edit|update|fix|correct|बदल|మార్చ|ಬದಲ|மாற்ற|മാറ്റ|تبدیل)/.test(n)) return { type: 'change_field', field: 'fullName' };
  if (/(change|edit|update|fix|correct).*(age)|उम्र|వయస|ವಯಸ್ಸು|வயது|വയസ്സ്|عمر/.test(n) && /(change|edit|update|fix|correct|बदल|మార్చ|ಬದಲ|மாற்ற|മാറ്റ|تبدیل)/.test(n)) return { type: 'change_field', field: 'age' };
  if (/(change|edit|update|fix|correct).*(weight)|वजन|బరువు|ತೂಕ|எடை|ഭാരം|وزن/.test(n) && /(change|edit|update|fix|correct|बदल|మార్చ|ಬದಲ|மாற்ற|മാറ്റ|تبدیل)/.test(n)) return { type: 'change_field', field: 'weight' };
  if (/(change|edit|update|fix|correct).*(gender)|लिंग|లింగ|ಲಿಂಗ|பாலின|ലിംഗ|جنس/.test(n) && /(change|edit|update|fix|correct|बदल|మార్చ|ಬದಲ|மாற்ற|മാറ്റ|تبدیل)/.test(n)) return { type: 'change_field', field: 'gender' };

  if (includesAny(n, COMMANDS.stop)) return { type: 'stop' };
  if (includesAny(n, COMMANDS.pause)) return { type: 'pause' };
  if (includesAny(n, COMMANDS.resume)) return { type: 'resume' };
  if (includesAny(n, COMMANDS.slow)) return { type: 'slow' };
  if (includesAny(n, COMMANDS.repeat)) return { type: 'repeat' };
  if (includesAny(n, COMMANDS.back)) return { type: 'back' };
  if (includesAny(n, COMMANDS.next)) return { type: 'next' };
  if (includesAny(n, COMMANDS.skip)) return { type: 'skip' };
  if (includesAny(n, COMMANDS.help)) return { type: 'help' };

  // health topic / question
  for (const [sectorId, keywords] of Object.entries(HEALTH_KEYWORDS)) {
    if (keywords.some((k) => n.includes(k.toLowerCase()))) {
      return { type: 'health_topic', sectorId, raw };
    }
  }

  // general health/nutrition questions
  const general = ['health', 'healthy', 'food', 'eat', 'nutrition', 'diet', 'water', 'exercise', 'yoga', 'sleep', 'salad', 'hair', 'checkup', 'doctor', 'fruit', 'vegetable', 'स्वास्थ्य', 'खाना', 'पानी', 'व्यायाम', 'योग', 'नींद', 'ఆరోగ్యం', 'ఆహారం', 'నీరు', 'వ్యాయామం', 'ನೀರೂ', 'ಆಹಾರ', 'ಆರೋಗ್ಯ', 'వ్యాయామ', 'உடல்நலம்', 'உணவு', 'தண்ணீர்', 'உடற்பயிற்சி', 'ആരോഗ്യം', 'ഭക്ഷണം', 'വെള്ളം', 'വ്യായാമം', 'صحت', 'کھانا', 'پانی', 'ورزش'];
  if (general.some((k) => n.includes(k.toLowerCase())) || raw.includes('?') || raw.length > 25) {
    return { type: 'health_general', raw };
  }

  return { type: 'unknown', raw };
}

const QUESTION_START_ASCII = /^(what|why|how|when|which|who|should|can|could|is|are|do|does|did|tell me|explain)\b/i;
const QUESTION_START_INDIC = /^(क्या|कैसे|क्यों|कब|कौन|ఏమి|ఎలా|ఎందుకు|ಏನು|ಹೇಗೆ|ಯಾವಾಗ|என்ன|எப்படி|ஏன்|എന്ത്|എങ്ങനെ|എന്തുകൊണ്ട്|کیا|کیسے|کیوں)/;

export function isQuestionLike(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  if (value.includes('?') || value.includes('؟')) return true;
  return QUESTION_START_ASCII.test(value) || QUESTION_START_INDIC.test(value);
}

export function parseYesNo(text) {
  const n = norm(text);
  if (includesAny(n, COMMANDS.yes)) return 'yes';
  if (includesAny(n, COMMANDS.no)) return 'no';
  if (includesAny(n, COMMANDS.sometimes)) return 'sometimes';
  return null;
}

function matchesPhrase(normalizedText, phrase) {
  const needle = norm(phrase).trim();
  if (!needle) return false;
  // Boundary-safe match for ASCII words/phrases prevents "male" matching inside "female".
  if (/^[a-z0-9 ]+$/.test(needle)) {
    const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(^|[^a-z0-9])' + esc + '([^a-z0-9]|$)', 'i');
    return re.test(normalizedText);
  }
  return normalizedText.includes(needle);
}

function matchesAny(normalizedText, phrases) {
  return phrases.some((v) => matchesPhrase(normalizedText, v));
}

export function parseGender(text, t) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const n = norm(raw);
  const male = ["home.male","male","man","boy","पुरुष","పురుషుడు","ಪುರುಷ","ஆண்","പുരുഷൻ","مرد"];
  const female = ["home.female","female","woman","girl","महिला","స్త్రీ","ಮಹಿಳೆ","பெண்","സ്ത്രീ","عورت"];
  const other = ["home.other","other","अन्य","ఇతర","ಇತರೆ","மற்றவை","മറ്റുള്ളവ","دیگر"];
  const pna = ["home.preferNot","prefer not","prefer not to say","नहीं बताना","చెప్పను","ಹೇಳುವುದಿಲ್ಲ","சொல்ல விரும்பவில்லை","പറയാൻ ആഗ്രഹിക്കുന്നില്ല","نہیں بتانا"];

  // Resolve localized labels at runtime (may differ from baked defaults)
  const malePhrases = [t('home.male'), ...male];
  const femalePhrases = [t('home.female'), ...female];
  const otherPhrases = [t('home.other'), ...other];
  const pnaPhrases = [t('home.preferNot'), ...pna];

  const isFemale = matchesAny(n, femalePhrases);
  const isMale = matchesAny(n, malePhrases);
  const isOther = matchesAny(n, otherPhrases);
  const isPna = matchesAny(n, pnaPhrases);

  // Ambiguous or unclear: do not guess. Ask the user to repeat/select manually.
  const matchCount = [isFemale, isMale, isOther, isPna].filter(Boolean).length;
  const result = (matchCount === 1)
    ? (isFemale ? 'female' : isMale ? 'male' : isOther ? 'other' : isPna ? 'prefer-not' : null)
    : null;
  console.log('[NUTRICARE reg] parseGender', { raw, normalized: n, isFemale, isMale, isOther, isPna, matchCount, result });
  return result;
}

const NUMBER_WORDS = {
  // English
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  // Hindi
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19,
  'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90,
  // Telugu
  'సున్నా': 0, 'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10,
  'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70, 'ఎనభై': 80, 'తొంభై': 90,
  // Kannada
  'ಸೊನ್ನೆ': 0, 'ಒಂದು': 1, 'ಎರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8, 'ಒಂಬತ್ತು': 9, 'ಹತ್ತು': 10,
  'ಇಪ್ಪತ್ತು': 20, 'ಮೂವತ್ತು': 30, 'ನಲವತ್ತು': 40, 'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90,
  // Tamil
  'பூஜ்யம்': 0, 'ஒன்று': 1, 'இரண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'ஐந்து': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10,
  'இருபது': 20, 'முப்பது': 30, 'நாற்பது': 40, 'ஐம்பது': 50, 'அறுபது': 60, 'எழுபது': 70, 'எண்பது': 80, 'தொண்ணூறு': 90,
  // Malayalam
  'പൂജ്യം': 0, 'ഒന്ന്': 1, 'രണ്ട്': 2, 'മൂന്ന്': 3, 'നാല്': 4, 'അഞ്ച്': 5, 'ആറ്': 6, 'ഏഴ്': 7, 'എട്ട്': 8, 'ഒമ്പത്': 9, 'പത്ത്': 10,
  'ഇരുപത്': 20, 'മുപ്പത്': 30, 'നാല്പത്': 40, 'അമ്പത്': 50, 'അറുപത്': 60, 'എഴുപത്': 70, 'എൺപത്': 80, 'തൊണ്ണൂറ്': 90,
  // Urdu
  'صفر': 0, 'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5, 'چھ': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10,
  'بیس': 20, 'تیس': 30, 'چالیس': 40, 'پچاس': 50, 'ساٹھ': 60, 'ستر': 70, 'اسی': 80, 'نوے': 90,
};

const HUNDRED_WORDS = ['hundred', 'सौ', 'వంద', 'ನೂರು', 'நூறு', 'നൂറ്', 'سو'];

const DIGIT_GROUPS = [
  '0123456789', // ASCII
  '०१२३४५६७८९', // Devanagari
  '౦౧౨౩౪౫౬౭౮౯', // Telugu
  '೦೧೨೩೪೫೬೭೮೯', // Kannada
  '௦௧௨௩௪௫௬௭௮௯', // Tamil
  '൦൧൨൩൪൫൬൭൮൯', // Malayalam
  '۰۱۲۳۴۵۶۷۸۹', // Urdu / Eastern Arabic-Indic
  '٠١٢٣٤٥٦٧٨٩', // Arabic-Indic
];

function normalizeDigits(text) {
  let out = String(text || '');
  for (const group of DIGIT_GROUPS.slice(1)) {
    out = out.replace(/[^\u0000-\u007f]/g, (ch) => {
      const idx = group.indexOf(ch);
      return idx >= 0 ? String(idx) : ch;
    });
  }
  return out;
}

export function parseNumber(text) {
  const normalized = normalizeDigits(text);
  const cleaned = normalized.replace(/[^\d.]/g, ' ').trim();
  const match = cleaned.match(/\d+(\.\d+)?/);
  if (match) {
    const num = Number(match[0]);
    return Number.isFinite(num) ? num : null;
  }
  // Fall back to spoken number words in the supported languages.
  const tokens = norm(normalized).trim().split(' ').filter(Boolean);
  let total = 0;
  let found = false;
  for (const token of tokens) {
    if (HUNDRED_WORDS.includes(token)) {
      total = (total || 1) * 100;
      found = true;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, token)) {
      total += NUMBER_WORDS[token];
      found = true;
    }
  }
  return found ? total : null;
}

export function parseName(text) {
  const raw = String(text || '').trim().replace(/\s+/g, ' ');
  // remove common spoken prefixes in all supported languages
  const cleaned = raw
    .replace(/^(my name is|name is|i am|i'm|this is|mera naam hai|mera naam|naam|na peru|naa peru|nanna hesaru|nan hesaru|en peru|ente peru|मेरा नाम है|मेरा नाम|నా పేరు|నేను|ನನ್ನ ಹೆಸರು|ನಾನು|என் பெயர்|நான்|എന്റെ പേര്|ഞാൻ|میرا نام|میں)\s+/i, '')
    .trim();
  return cleaned;
}

export function getSectorFromText(text) {
  const intent = parseIntent(text);
  if (intent.type === 'health_topic') return intent.sectorId;
  return null;
}

export function buildHealthAnswer({ sectorId, t, profile }) {
  const sector = SECTORS.find((s) => s.id === sectorId);
  if (!sector) return null;
  const title = t(`sector.${sectorId}.title`);
  const def = t(`sector.${sectorId}.definition`);
  const symptoms = t(`sector.${sectorId}.symptoms`);
  const prevention = t(`sector.${sectorId}.prevention`);
  const foods = t(`sector.${sectorId}.helpfulFoods`);
  const doctor = t(`sector.${sectorId}.doctorWhen`);
  const age = profile?.age ? ` (${t('home.age')}: ${profile.age})` : '';
  const weight = profile?.weight ? ` (${t('home.weight')}: ${profile.weight} kg)` : '';
  const personal = (age || weight) ? `${age}${weight}. ` : '';
  return [
    `${title}${personal}`,
    def,
    `${t('info.symptomsTitle')}: ${symptoms}`,
    `${t('info.preventionTitle')}: ${prevention}`,
    `${t('info.foodsTitle')}: ${foods}`,
    `${t('info.doctorTitle')}: ${doctor}`,
    t('assistant.healthDisclaimer'),
  ].join('\n\n');
}

export function buildGeneralHealthAnswer({ t, raw }) {
  const n = norm(raw);
  const tips = [];
  // give targeted but safe general awareness
  if (n.includes('water') || n.includes('drink') || n.includes('पानी') || n.includes('నీరు') || n.includes('ನೀರ') || n.includes('தண்ணீர்') || n.includes('വെള്ളം')) {
    tips.push(t('dashboard.tip1'));
  }
  if (n.includes('food') || n.includes('diet') || n.includes('fruit') || n.includes('vegetable') || n.includes('salad') || n.includes('खाना') || n.includes('आहार') || n.includes('ఆహారం') || n.includes('ಆಹಾರ') || n.includes('உணவு') || n.includes('ഭക്ഷണം') || n.includes('کھانا')) {
    tips.push(t('dashboard.tip2'));
  }
  if (n.includes('sleep') || n.includes('rest') || n.includes('नींद') || n.includes('ನಿದ್ರೆ') || n.includes('தூக்கம்') || n.includes('ഉറക്കം') || n.includes('نیند')) {
    tips.push(t('dashboard.tip3'));
  }
  if (n.includes('exercise') || n.includes('walk') || n.includes('yoga') || n.includes('व्यायाम') || n.includes('योग') || n.includes('వ్యాయామ') || n.includes('ಯೋಗ') || n.includes('உடற்பயிற்சி') || n.includes('വ്യായാമം') || n.includes('ورزش')) {
    tips.push(t('suggestions.noteIndividual'));
  }
  if (!tips.length) {
    tips.push(t('assistant.generalHealth'));
  }
  tips.push(t('assistant.healthDisclaimer'));
  return tips.join('\n\n');
}
