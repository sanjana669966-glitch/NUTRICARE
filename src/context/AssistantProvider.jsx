import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { getSpeechLocale, getTtsLocale, LANGUAGES } from '../data/languages';
import { canRecognize, canSpeak, createRecognizer, pauseSpeaking, resumeSpeaking, speakText, stopSpeaking } from '../services/voiceService';
import { buildGeneralHealthAnswer, buildHealthAnswer, detectLanguageCommand, isQuestionLike, parseIntent, parseYesNo } from '../services/assistantEngine';
import { getSector } from '../data/sectors';

export const AssistantContext = createContext(null);

const PREF_KEY = 'nutricare.assistant.enabled';

function loadBool(key) {
  try { return localStorage.getItem(key) === 'true'; } catch { return false; }
}
function saveBool(key, value) {
  try { localStorage.setItem(key, value ? 'true' : 'false'); } catch { /* ignore */ }
}

const ROUTE_EXPLAIN = {
  '/': 'assistant.explainHome',
  '/dashboard': 'assistant.explainDashboard',
  '/scanner': 'assistant.explainScanner',
  '/fitness': 'assistant.explainFitness',
  '/sectors': 'assistant.explainSectors',
  '/sector-info': 'assistant.explainSectorInfo',
  '/assessment': 'assistant.explainAssessment',
  '/suggestions': 'assistant.explainSuggestions',
  '/doctor': 'assistant.explainDoctor',
  '/report': 'assistant.explainReport',
  '/history': 'assistant.explainHistory',
  '/login': 'assistant.explainLogin',
};
const ROUTE_HOWTO = {
  '/': 'assistant.howHome',
  '/dashboard': 'assistant.howDashboard',
  '/scanner': 'assistant.howScanner',
  '/fitness': 'assistant.howFitness',
  '/sectors': 'assistant.howSectors',
  '/sector-info': 'assistant.howSectorInfo',
  '/assessment': 'assistant.howAssessment',
  '/suggestions': 'assistant.howSuggestions',
  '/doctor': 'assistant.howDoctor',
  '/report': 'assistant.howReport',
  '/history': 'assistant.howHistory',
  '/login': 'assistant.howLogin',
};

// Fallback spoken navigation for the eight-step journey. Pages with their own
// handlers (home registration, assessment) intercept these commands first.
const ROUTE_NEXT = {
  '/': '/dashboard',
  '/dashboard': '/sectors',
  '/scanner': '/sectors',
  '/fitness': '/suggestions',
  '/sectors': null, // user must pick a health topic
  '/sector-info': '/assessment',
  '/assessment': '/fitness',
  '/suggestions': '/dashboard',
  '/doctor': '/report',
  '/report': null, // report should be saved/exported from the page
  '/history': '/sectors',
  '/login': '/dashboard',
};
function normText(v) {
  return String(v || '').toLowerCase().replace(/[?.,!]/g, ' ').replace(/\s+/g, ' ').trim();
}

function matchSectorFromText(text, t) {
  const n = normText(text);
  if (!n) return null;
  const ids = ['deficiencies','dehydration','malnutrition','bloodPressure','diabetes','anaemia'];
  // match localized title or key words from title
  for (const id of ids) {
    const title = normText(t(`sector.${id}.title`));
    if (title && (n.includes(title) || title.includes(n))) return id;
  }
  // common spoken names
  const map = [
    ['deficiencies', ['deficiency','deficiencies','vitamin deficiency','mineral deficiency','nutrient deficiency','पोषक तत्व','कमी','పోషక లోప','ಪೋಷಕಾಂಶ ಕೊರತೆ','ஊட்டச்சத்து குறைபாடு','പോഷകക്കുറവ്','غذائی کمی']],
    ['dehydration', ['dehydration','dehydrate','water loss','डिहाइड्रेशन','पानी की कमी','నిర్జలీకరణం','ನೀರಿನ ಕೊರತೆ','நீரிழப்பு','നിർജലീകരണം','پانی کی کمی']],
    ['malnutrition', ['malnutrition','malnourished','under nutrition','कुपोषण','పోషకాహార లోపం','ಅಪೌಷ್ಟಿಕತೆ','சத்துக்குறைவு','അപോഷണം','غذائی قلت']],
    ['bloodPressure', ['blood pressure','bp','hypertension','high bp','low bp','ब्लड प्रेशर','रक्तचाप','రక్తపోటు','ರಕ್ತದೊತ್ತಡ','இரத்த அழுத்தம்','രക്തസമ്മർദ്ദം','بلڈ پریشر','فشار خون']],
    ['diabetes', ['diabetes','sugar','blood sugar','मधुमेह','डायबिटीज','శుగర్','డయాబెటిస్','ಮಧುಮೇಹ','ಸಕ್ಕರೆ ಕಾಯಿಲೆ','நீரிழிவு','சர்க்கரை நோய்','പ്രമേഹം','പഞ്ചസാര','ذیابیطس','شوگر']],
    ['anaemia', ['anaemia','anemia','low hemoglobin','low haemoglobin','एनीमिया','खून की कमी','రక్తహీనత','ರಕ್ತಹೀನತೆ','இரத்தசோகை','രക്തഹീനത','خون کی کمی']],
  ];
  for (const [id, words] of map) {
    if (words.some((w) => n.includes(normText(w)))) return id;
  }
  return null;
}

const ROUTE_PREV = {
  '/': null,
  '/dashboard': '/',
  '/scanner': '/dashboard',
  '/fitness': '/assessment',
  '/sectors': '/dashboard',
  '/sector-info': '/sectors',
  '/assessment': '/sector-info',
  '/suggestions': '/fitness',
  '/doctor': '/suggestions',
  '/report': '/doctor',
  '/history': '/dashboard',
  '/login': '/',
};

export function AssistantProvider({ children }) {
  const { t, language, setLanguage } = useTranslation();
  const { profile, draft, updateDraft } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [enabled, setEnabled] = useState(() => loadBool(PREF_KEY));
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | listening | processing | speaking
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [messages, setMessages] = useState([]);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [activeField, setActiveField] = useState(null); // for registration/questionnaire helpers

  const recognizerRef = useRef(null);
  const enabledRef = useRef(enabled);
  const mutedRef = useRef(muted);
  const slowRef = useRef(slow);
  const langRef = useRef(language);
  const tRef = useRef(t);
  const locationRef = useRef(location.pathname);
  const lastAutoPathRef = useRef(''); // last route auto-explained during this enabled session
  const lastSpokenRef = useRef('');
  const handlersRef = useRef({}); // pages can register handlers
  const pendingListenRef = useRef(null); // {onResult, onError}
  const idRef = useRef(0);
  const opRef = useRef(0);
  const commandOpRef = useRef(0);
  const speakOpRef = useRef(0);
  const activeSpeakRef = useRef(null);
  const pendingSectorRef = useRef(null);

  useEffect(() => { enabledRef.current = enabled; saveBool(PREF_KEY, enabled); }, [enabled]);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { slowRef.current = slow; }, [slow]);
  useEffect(() => { langRef.current = language; }, [language]);
  useEffect(() => { tRef.current = t; }, [t]);
  useEffect(() => {
    const prev = locationRef.current;
    locationRef.current = location.pathname;
    if (location.pathname !== '/sectors') pendingSectorRef.current = null;
    // Abort any in-flight listening from previous page (handlers are page-scoped).
    if (prev !== location.pathname) {
      commandOpRef.current += 1; // invalidate stale async command responses
      try { recognizerRef.current?.abort?.(); } catch { /* ignore */ }
      pendingListenRef.current = null;
      setInterim('');
      setStatus((st) => (st === 'listening' || st === 'processing' ? 'idle' : st));
    }
  }, [location.pathname]);

  const pushMessage = useCallback((role, text) => {
    if (!text) return;
    const id = ++idRef.current;
    setMessages((prev) => [...prev.slice(-24), { id, role, text, at: Date.now() }]);
  }, []);

  const stopListening = useCallback(() => {
    try { recognizerRef.current?.abort?.(); } catch { /* ignore */ }
    setInterim('');
    if (status === 'listening') setStatus('idle');
  }, [status]);

  const stop = useCallback(() => {
    opRef.current += 1; // invalidate in-flight async handlers
    commandOpRef.current += 1;
    speakOpRef.current += 1;
    try { activeSpeakRef.current?.cancel?.(); } catch { /* ignore */ }
    activeSpeakRef.current = null;
    pendingSectorRef.current = null;
    pendingListenRef.current = null;
    stopSpeaking();
    setPaused(false);
    try { recognizerRef.current?.abort?.(); } catch { /* ignore */ }
    setInterim('');
    setStatus('idle');
  }, []);

  const pause = useCallback(() => {
    if (!enabledRef.current) return;
    if (pauseSpeaking()) { setPaused(true); setStatus('paused'); }
  }, []);

  const resume = useCallback(() => {
    if (!enabledRef.current) return;
    if (resumeSpeaking()) { setPaused(false); setStatus('speaking'); }
  }, []);

  const speak = useCallback((text, opts = {}) => {
    const value = String(text || '').trim();
    if (!value) return;
    lastSpokenRef.current = value;
    setPaused(false);
    if (!enabledRef.current || mutedRef.current || !canSpeak()) {
      // When muted/unsupported, still show text in panel; no audio.
      if (!canSpeak() && enabledRef.current && opts.notifyUnsupported) {
        setError(tRef.current('assistant.ttsNotSupported'));
      }
      setStatus((s) => (s === 'speaking' || s === 'processing' || s === 'paused' ? 'idle' : s));
      if (opts.onEnd) opts.onEnd();
      return;
    }
    const speakOp = ++speakOpRef.current;
    try { activeSpeakRef.current?.cancel?.(); } catch { /* ignore */ }
    setStatus('speaking');
    activeSpeakRef.current = speakText({
      text: value,
      lang: getTtsLocale(langRef.current),
      rate: slowRef.current ? 0.82 : 1,
      onStart: () => { if (speakOpRef.current !== speakOp) return; setStatus('speaking'); },
      onEnd: () => {
        if (speakOpRef.current !== speakOp) return;
        setPaused(false);
        setStatus((s) => (s === 'speaking' || s === 'paused' || s === 'processing' ? 'idle' : s));
        opts.onEnd?.();
      },
      onError: () => {
        if (speakOpRef.current !== speakOp) return;
        setPaused(false);
        setStatus('idle');
        setError(tRef.current('assistant.ttsNotSupported'));
        opts.onEnd?.();
      },
      onVoiceMissing: (missingLang) => {
        if (speakOpRef.current !== speakOp) return;
        const langName = (LANGUAGES.find((l) => l.code === langRef.current)?.nativeName) || missingLang || langRef.current;
        setError(tRef.current('assistant.ttsLangUnavailable', { language: langName }));
      },
    });
  }, []);

  const say = useCallback((text, opts = {}) => {
    const value = String(text || '').trim();
    if (!value) return;
    pushMessage('assistant', value);
    setError('');
    if (opts.speak !== false) {
      speak(value, opts);
    } else {
      // Avoid leaving status stuck at "processing" when we intentionally show text only.
      setStatus((s) => (s === 'processing' ? 'idle' : s));
    }
  }, [pushMessage, speak]);

  const getPageExplanation = useCallback(() => {
    const path = locationRef.current;
    const key = ROUTE_EXPLAIN[path] || 'assistant.explainHome';
    const howKey = ROUTE_HOWTO[path];
    const how = howKey ? ` ${tRef.current(howKey)}` : '';
    // Add contextual detail and page-specific interactive prompt.
    let extra = how;
    if ((path === '/sector-info' || path === '/assessment') && draft?.sectorId) {
      const sector = getSector(draft.sectorId);
      if (sector) {
        const title = tRef.current(`sector.${draft.sectorId}.title`);
        if (path === '/sector-info') {
          const def = tRef.current(`sector.${draft.sectorId}.definition`);
          extra = ` ${title}. ${def} ${tRef.current('assistant.howSectorInfo')}`;
        } else {
          extra = `${how} ${title}.`;
        }
      }
    }
    if (path === '/dashboard') extra = `${how} ${tRef.current('assistant.dashboardAsk')}`;
    if (path === '/scanner') extra = `${how} ${tRef.current('assistant.scannerAskType')}`;
    if (path === '/sectors') {
      const names = (typeof window !== 'undefined' ? ['deficiencies','dehydration','malnutrition','bloodPressure','diabetes','anaemia'] : []).map((id) => tRef.current(`sector.${id}.title`)).join(', ');
      extra = `${how} ${tRef.current('assistant.sectorListVoice')} ${names}.`;
    }
    if (path === '/login') extra = `${how} ${tRef.current('assistant.loginAsk')}`;
    if (path === '/suggestions') extra = `${how} ${tRef.current('assistant.suggestionsAsk')}`;
    if (path === '/doctor') extra = `${how} ${tRef.current('assistant.doctorAsk')}`;
    if (path === '/report') extra = `${how} ${tRef.current('assistant.reportAsk')}`;
    if (path === '/history') extra = `${how} ${tRef.current('assistant.historyAsk')}`;
    return `${tRef.current(key)}${extra}`;
  }, [draft?.sectorId]);

  async function askServer(message) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const apiBase = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
      const res = await fetch(`${apiBase}/api/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          language: langRef.current,
          context: `page=${locationRef.current}; sector=${draft?.sectorId || ''}; age=${profile?.age || ''}; weight=${profile?.weight || ''}`,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.answer || null;
    } catch {
      return null;
    }
  }

  const handleCommand = useCallback(async (raw) => {
    const text = String(raw || '').trim();
    if (!text) return;
    const myOp = ++commandOpRef.current;
    const stale = () => myOp !== commandOpRef.current || !enabledRef.current;
    pushMessage('user', text);
    setError('');
    setPaused(false);
    setStatus('processing');

    const intent = parseIntent(text);

    // language change
    if (intent.type === 'change_language') {
      if (intent.language === 'unknown') {
        say(tRef.current('assistant.commandLanguageUnsupported'));
        return;
      }
      const lang = intent.language;
      const name = LANGUAGES.find((l) => l.code === lang)?.nativeName || lang;
      setLanguage(lang);
      // speak after language state updates; use small timeout
      setTimeout(() => {
        const msg = tRef.current('assistant.commandLanguageChanged', { language: name });
        pushMessage('assistant', msg);
        speak(msg);
      }, 50);
      return;
    }

    // Confirm a spoken sector selection (Sectors page)
    if (locationRef.current === '/sectors') {
      const matchedSector = matchSectorFromText(text, tRef.current);
      if (pendingSectorRef.current) {
        const yn = parseYesNo(text);
        if (yn === 'yes') {
          const sectorId = pendingSectorRef.current;
          pendingSectorRef.current = null;
          const title = tRef.current(`sector.${sectorId}.title`);
          updateDraft({ sectorId, answers: {}, additionalSymptoms: '' });
          say(tRef.current('assistant.sectorSelected', { sector: title }), { speak: false });
          navigate('/sector-info');
          return;
        }
        if (yn === 'no') {
          pendingSectorRef.current = null;
          say(tRef.current('assistant.sectorCancelled'));
          return;
        }
        if (matchedSector && matchedSector !== pendingSectorRef.current) {
          pendingSectorRef.current = matchedSector;
          const title = tRef.current(`sector.${matchedSector}.title`);
          say(tRef.current('assistant.sectorConfirm', { sector: title }));
          return;
        }
        // fall through for commands like stop/help/next
      } else if (matchedSector && intent.type !== 'health_topic') {
        pendingSectorRef.current = matchedSector;
        const title = tRef.current(`sector.${matchedSector}.title`);
        say(tRef.current('assistant.sectorConfirm', { sector: title }));
        return;
      }
    }

    // give page handlers first chance (registration/assessment flows)
    const handler = handlersRef.current[locationRef.current];
    if (handler?.onUserText) {
      const consumed = await handler.onUserText(text, intent);
      if (consumed) return; // handler owns the spoken response and status
    }

    switch (intent.type) {
      case 'stop':
        stop();
        pushMessage('assistant', tRef.current('assistant.commandStopped'));
        return;
      case 'pause':
        pause();
        pushMessage('assistant', tRef.current('assistant.paused'));
        return;
      case 'resume':
        resume();
        pushMessage('assistant', tRef.current('assistant.resumed'));
        return;
      case 'slow':
        setSlow(true);
        say(tRef.current('assistant.commandSlow'));
        return;
      case 'repeat': {
        const msg = lastSpokenRef.current || getPageExplanation();
        pushMessage('assistant', tRef.current('assistant.replayed'));
        speak(msg);
        return;
      }
      case 'back': {
        const prev = ROUTE_PREV[locationRef.current];
        if (prev) {
          // Do not speak the acknowledgment: the target page explains itself.
          say(tRef.current('assistant.commandGoBack'), { speak: false });
          navigate(prev);
        } else if (window.history.length > 1 && locationRef.current !== '/') {
          say(tRef.current('assistant.commandGoBack'), { speak: false });
          navigate(-1);
        } else {
          say(tRef.current('assistant.commandCannotGoBack'));
        }
        return;
      }
      case 'next': {
        // delegate to page handler if present
        if (handler?.goNext) {
          const res = await handler.goNext();
          if (res?.message) say(res.message);
          else say(tRef.current('assistant.commandGoNext'));
          return;
        }
        const nextPath = ROUTE_NEXT[locationRef.current];
        if (nextPath && locationRef.current === '/login' && !profile) {
          say(tRef.current('assistant.commandCannotGoNext'));
          return;
        }
        if (nextPath) {
          say(tRef.current('assistant.commandGoNext'), { speak: false });
          navigate(nextPath);
        } else if (locationRef.current === '/sectors') {
          say(tRef.current('assistant.commandSelectSector'));
        } else if (locationRef.current === '/report') {
          say(tRef.current('assistant.commandSaveReport'));
        } else {
          say(tRef.current('assistant.commandCannotGoNext'));
        }
        return;
      }
      case 'help':
        say(tRef.current('assistant.commandHelp'));
        return;
      case 'skip':
        say(tRef.current('assistant.skipped'));
        return;
      case 'change_field': {
        if (handler?.changeField) {
          await handler.changeField(intent.field);
          return;
        }
        // default: navigate home for registration fields
        if (['fullName', 'age', 'gender', 'weight'].includes(intent.field)) {
          say(tRef.current('assistant.regIntro'));
          navigate('/');
          return;
        }
        say(tRef.current('assistant.unknownCommand'));
        return;
      }
      case 'health_topic': {
        // On the sector chooser, a spoken topic selects it after confirmation.
        if (locationRef.current === '/sectors') {
          const title = tRef.current(`sector.${intent.sectorId}.title`);
          pendingSectorRef.current = intent.sectorId;
          say(tRef.current('assistant.sectorConfirm', { sector: title }));
          return;
        }
        const answer = buildHealthAnswer({ sectorId: intent.sectorId, t: tRef.current, profile });
        say(answer || tRef.current('assistant.topicNotFound'));
        return;
      }
      case 'health_general': {
        // Descriptive statements on the questionnaire (for example "I have a
        // headache and fever") are symptoms, not questions. Let the page store
        // them before falling back to health Q&A.
        if (handler?.onFreeText && !isQuestionLike(text)) {
          const consumed = await handler.onFreeText(text, intent);
          if (consumed) return;
        }
        // If question mentions a known sector, answer that
        const found = Object.entries({ deficiencies: ['deficiency','vitamin','mineral','iron'], dehydration:['dehydrat','water','thirst'], malnutrition:['malnut','underweight','overweight','balanced diet'], bloodPressure:['blood pressure','bp','hypertension'], diabetes:['diabetes','sugar','glucose'], anaemia:['anemia','anaemia','hemoglobin','haemoglobin'] }).find(([, kws]) => kws.some(k => text.toLowerCase().includes(k)));
        if (found) { say(buildHealthAnswer({ sectorId: found[0], t: tRef.current, profile })); return; }
        const remote = await askServer(text);
        if (stale()) return;
        if (remote) { say(remote); return; }
        const answer = buildGeneralHealthAnswer({ t: tRef.current, raw: text });
        say(answer);
        return;
      }
      default: {
        // if on assessment page, let handler interpret as answer
        if (handler?.onFreeText) {
          const consumed = await handler.onFreeText(text, intent);
          if (consumed) return;
        }
        const remote = await askServer(text);
        if (stale()) return;
        if (remote) { say(remote); return; }
        say(tRef.current('assistant.unknownCommand'));
      }
    }
  }, [navigate, profile, draft, updateDraft, pushMessage, say, setLanguage, speak, stop]);

  const startListening = useCallback(({ onResult, onError } = {}) => {
    if (!enabledRef.current) return false;
    const op = ++opRef.current;
    if (!canRecognize()) {
      const msg = tRef.current('assistant.notSupported');
      setError(msg);
      pushMessage('assistant', msg);
      onError?.('unsupported');
      return false;
    }
    // stop any speech before listening
    speakOpRef.current += 1;
    stopSpeaking();
    setPaused(false);
    setError('');
    setInterim('');

    // recreate recognizer for current language
    try { recognizerRef.current?.abort?.(); } catch { /* ignore */ }
    const sttLang = getSpeechLocale(langRef.current);
    console.log('[NUTRICARE assistant] startListening', { appLang: langRef.current, sttLang, hasOnResult: Boolean(onResult) });
    const rec = createRecognizer({
      lang: sttLang,
      onStart: () => { if (opRef.current !== op) return; setStatus('listening'); },
      onResult: ({ interim: i, final }) => {
        if (opRef.current !== op || !enabledRef.current) return;
        setInterim(i || final || '');
        if (final) {
          console.log('[NUTRICARE assistant] final transcript', { final, appLang: langRef.current, sttLang: getSpeechLocale(langRef.current) });
          setInterim('');
          setStatus('processing');
          if (onResult) onResult(final);
          else handleCommand(final);
        }
      },
      onError: (err) => {
        if (opRef.current !== op) return;
        setInterim('');
        setStatus('idle');
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          const msg = tRef.current('assistant.permissionDenied');
          setError(msg); pushMessage('assistant', msg);
        } else if (err === 'no-speech') {
          const msg = tRef.current('assistant.noSpeech');
          setError(msg); pushMessage('assistant', msg);
        } else if (err === 'network') {
          const msg = tRef.current('assistant.networkError');
          setError(msg); pushMessage('assistant', msg);
        } else if (err === 'audio-capture') {
          const msg = tRef.current('assistant.permissionDenied');
          setError(msg); pushMessage('assistant', msg);
        } else if (err === 'language-not-supported' || err === 'unsupported') {
          const msg = tRef.current('assistant.notSupported');
          setError(msg); pushMessage('assistant', msg);
        } else if (err !== 'aborted') {
          setError(tRef.current('assistant.error'));
        }
        onError?.(err);
      },
      onEnd: () => {
        if (opRef.current !== op) return;
        setStatus((s) => (s === 'listening' ? 'idle' : s));
        if (pendingListenRef.current?.onEnd) pendingListenRef.current.onEnd();
      },
    });
    recognizerRef.current = rec;
    pendingListenRef.current = { onResult, onError };
    const started = rec?.start?.() ?? false;
    if (!started) {
      // start() already reported an error via callback when possible; ensure UI is not stuck.
      setStatus((s) => (s === 'listening' ? 'idle' : s));
    }
    return started;
  }, [handleCommand, pushMessage]);

  // stop everything when disabled
  useEffect(() => {
    if (!enabled) {
      stop();
      setError('');
    }
  }, [enabled, stop]);

  // language change while enabled: stop current speech/recognition (will use new lang next time)
  useEffect(() => {
    if (!enabledRef.current) return;
    // if speaking/listening, stop to avoid wrong-language continuation
    speakOpRef.current += 1; // invalidate old speech callbacks
    try { activeSpeakRef.current?.cancel?.(); } catch { /* ignore */ }
    activeSpeakRef.current = null;
    try { recognizerRef.current?.abort?.(); } catch { /* ignore */ }
    stopSpeaking();
    setPaused(false);
    setInterim('');
    setStatus((s) => (s === 'speaking' || s === 'listening' || s === 'paused' || s === 'processing' ? 'idle' : s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // Automatic explanation: on enable and on every new page/route entry.
  // Welcome is included only in the first explanation of an enabled session to avoid repeats.
  const welcomedRef = useRef(false);
  const getPageExplanationRef = useRef(getPageExplanation);
  useEffect(() => { getPageExplanationRef.current = getPageExplanation; }, [getPageExplanation]);

  useEffect(() => {
    if (!enabled) {
      welcomedRef.current = false;
      lastAutoPathRef.current = '';
      return;
    }
    const path = location.pathname;
    // Explain on each route entry while enabled (including revisits), but not on
    // same-path re-renders (e.g. state updates) that would duplicate speech.
    if (lastAutoPathRef.current === path) return;
    lastAutoPathRef.current = path;

    const timer = setTimeout(() => {
      if (!enabledRef.current || locationRef.current !== path) return;
      setOpen(true); // show visible listening/speaking state during automatic guidance
      const handler = handlersRef.current[path];
      if (handler?.suppressAutoExplain) return; // page owns the spoken intro
      const explanation = getPageExplanationRef.current();
      const first = !welcomedRef.current;
      if (first) welcomedRef.current = true;
      const msg = first ? `${tRef.current('assistant.welcome')} ${explanation}` : explanation;
      pushMessage('assistant', msg);
      speak(msg, { notifyUnsupported: first });
    }, 250); // short delay so page handlers mount/register first
    return () => clearTimeout(timer);
  }, [enabled, location.pathname, pushMessage, speak]);

  const registerHandler = useCallback((path, handler) => {
    handlersRef.current[path] = handler;
    return () => {
      if (handlersRef.current[path] === handler) delete handlersRef.current[path];
    };
  }, []);

  const markPageSeen = useCallback((path) => {
    // Mark this route as handled so the provider does not auto-explain it again
    // during the same visit. Pages with custom voice flows call this.
    lastAutoPathRef.current = path || locationRef.current;
  }, []);

  const replay = useCallback(() => {
    if (!enabledRef.current) return;
    const msg = lastSpokenRef.current || getPageExplanation();
    pushMessage('assistant', tRef.current('assistant.replayed'));
    speak(msg);
  }, [getPageExplanation, pushMessage, speak]);

  const toggleEnabled = useCallback((next) => {
    const value = typeof next === 'boolean' ? next : !enabledRef.current;
    enabledRef.current = value; // sync so same-gesture startListening works
    setEnabled(value);
    if (value) {
      setOpen(true);
      lastAutoPathRef.current = ''; // allow current page to explain on this enable
      setError('');
      // current-page explanation is spoken by the page-explanation effect
    } else {
      lastAutoPathRef.current = '';
      stop();
      pushMessage('assistant', tRef.current('assistant.disabled'));
    }
  }, [pushMessage, stop]);

  const value = useMemo(() => ({
    enabled, setEnabled: toggleEnabled, toggleEnabled,
    open, setOpen,
    status, muted, setMuted, paused, slow, setSlow,
    messages, interim, error, setError,
    canRecognize: canRecognize(),
    canSpeak: canSpeak(),
    startListening, stopListening, stop, pause, resume, speak, say, replay,
    handleCommand, registerHandler, markPageSeen,
    activeField, setActiveField,
    getPageExplanation,
    clearMessages: () => setMessages([]),
  }), [enabled, toggleEnabled, open, status, muted, paused, slow, messages, interim, error, startListening, stopListening, stop, pause, resume, speak, say, replay, handleCommand, registerHandler, markPageSeen, activeField, getPageExplanation]);

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
