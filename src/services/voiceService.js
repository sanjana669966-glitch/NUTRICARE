export function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function getSpeechSynthesis() {
  if (typeof window === 'undefined') return null;
  return window.speechSynthesis || null;
}

export function canRecognize() {
  return Boolean(getSpeechRecognition());
}

export function canSpeak() {
  return Boolean(getSpeechSynthesis());
}

function normalizeLang(value) {
  return String(value || '').trim().toLowerCase().replace('_', '-');
}

function baseLang(value) {
  return normalizeLang(value).split('-')[0];
}

function pickVoice(lang, voicesInput) {
  const synth = getSpeechSynthesis();
  const voices = voicesInput || (synth ? synth.getVoices() || [] : []);
  if (!voices.length) return null;
  const target = normalizeLang(lang || 'en-IN');
  const base = baseLang(target);
  const exact = voices.find((v) => normalizeLang(v.lang) === target);
  if (exact) return exact;
  const starts = voices.find((v) => normalizeLang(v.lang).startsWith(base + '-'));
  if (starts) return starts;
  const baseExact = voices.find((v) => baseLang(v.lang) === base);
  if (baseExact) return baseExact;
  const contains = voices.find((v) => normalizeLang(v.lang).includes(base));
  return contains || null;
}

export function hasVoiceForLang(lang) {
  const synth = getSpeechSynthesis();
  if (!synth) return false;
  const voices = synth.getVoices() || [];
  if (!voices.length) return null; // unknown (voices not loaded yet)
  return Boolean(pickVoice(lang, voices));
}

function waitForVoices(timeoutMs = 1200) {
  const synth = getSpeechSynthesis();
  if (!synth) return Promise.resolve([]);
  const existing = synth.getVoices() || [];
  if (existing.length) return Promise.resolve(existing);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { synth.removeEventListener?.('voiceschanged', handler); } catch { /* ignore */ }
      clearTimeout(timer);
      resolve(synth.getVoices() || []);
    };
    const handler = () => {
      const v = synth.getVoices() || [];
      if (v.length) finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    try { synth.addEventListener?.('voiceschanged', handler); } catch { /* ignore */ }
    // Some browsers need a nudge.
    try { synth.getVoices(); } catch { /* ignore */ }
  });
}

export function createRecognizer({ lang = 'en-IN', onResult, onError, onEnd, onStart } = {}) {
  const Ctor = getSpeechRecognition();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => onStart?.();
  recognition.onerror = (event) => onError?.(event?.error || 'error');
  recognition.onend = () => onEnd?.();
  recognition.onresult = (event) => {
    let interim = '';
    let final = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const transcript = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) final += transcript;
      else interim += transcript;
    }
    const payload = { interim: interim.trim(), final: final.trim() };
    if (payload.final || payload.interim) {
      console.log('[NUTRICARE voice] STT result', { lang: recognition.lang, interim: payload.interim, final: payload.final });
    }
    onResult?.(payload);
  };

  return {
    start() {
      try {
        recognition.lang = lang;
        console.log('[NUTRICARE voice] STT start', { lang: recognition.lang });
        recognition.start();
        return true;
      } catch (e) {
        // start() can throw if already started; report error
        onError?.(e?.name || 'start-failed');
        return false;
      }
    },
    stop() {
      try { recognition.stop(); } catch { /* ignore */ }
    },
    abort() {
      try { recognition.abort(); } catch { /* ignore */ }
    },
    setLang(next) { lang = next; try { recognition.lang = next; } catch { /* ignore */ } },
  };
}

export function speakText({ text, lang = 'en-IN', rate = 1, onStart, onEnd, onError, onVoiceMissing } = {}) {
  const synth = getSpeechSynthesis();
  if (!synth || !text) {
    onError?.('unsupported');
    return null;
  }

  let cancelled = false;
  // cancel any existing utterance before speaking new one
  try { synth.cancel(); } catch { /* ignore */ }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.pitch = 1;

  utterance.onstart = () => { if (!cancelled) onStart?.(); };
  utterance.onend = () => { if (!cancelled) onEnd?.(); };
  utterance.onerror = (e) => {
    if (cancelled) return;
    // 'canceled'/'interrupted' are expected when we stop
    if (e?.error === 'canceled' || e?.error === 'interrupted') { onEnd?.(); return; }
    onError?.(e?.error || 'tts-error');
  };

  // Resolve voices asynchronously (some browsers load them lazily).
  waitForVoices(1200).then((voices) => {
    if (cancelled) return;
    const voice = pickVoice(lang, voices);
    if (voice) {
      utterance.voice = voice;
    } else if (voices && voices.length > 0) {
      // Voices are known but none match this language; still try with lang tag.
      onVoiceMissing?.(lang);
    }
    try {
      synth.speak(utterance);
    } catch (e) {
      if (!cancelled) onError?.(e?.name || 'tts-error');
    }
  });

  return {
    cancel() {
      cancelled = true;
      try { synth.cancel(); } catch { /* ignore */ }
    },
  };
}

export function pauseSpeaking() {
  const synth = getSpeechSynthesis();
  if (!synth) return false;
  try { synth.pause(); return true; } catch { return false; }
}

export function resumeSpeaking() {
  const synth = getSpeechSynthesis();
  if (!synth) return false;
  try { synth.resume(); return true; } catch { return false; }
}

export function stopSpeaking() {
  const synth = getSpeechSynthesis();
  if (!synth) return;
  try { synth.cancel(); } catch { /* ignore */ }
}
