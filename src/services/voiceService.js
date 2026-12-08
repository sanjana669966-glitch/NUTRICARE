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

function pickVoice(lang) {
  const synth = getSpeechSynthesis();
  if (!synth) return null;
  const voices = synth.getVoices() || [];
  if (!voices.length) return null;
  const target = String(lang || 'en-IN').toLowerCase();
  const base = target.split('-')[0];
  const exact = voices.find((v) => v.lang.toLowerCase() === target);
  if (exact) return exact;
  const starts = voices.find((v) => v.lang.toLowerCase().startsWith(base));
  if (starts) return starts;
  const contains = voices.find((v) => v.lang.toLowerCase().includes(base));
  return contains || null;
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
    onResult?.({ interim: interim.trim(), final: final.trim() });
  };

  return {
    start() {
      try {
        recognition.lang = lang;
        recognition.start();
        return true;
      } catch (e) {
        // start() can throw if already started; try stop+start pattern not needed, report error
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

export function speakText({ text, lang = 'en-IN', rate = 1, onStart, onEnd, onError } = {}) {
  const synth = getSpeechSynthesis();
  if (!synth || !text) {
    onError?.('unsupported');
    return null;
  }
  // cancel any existing utterance before speaking new one
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.pitch = 1;
  const voice = pickVoice(lang);
  if (voice) utterance.voice = voice;
  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = (e) => {
    // 'canceled'/'interrupted' are expected when we stop
    if (e?.error === 'canceled' || e?.error === 'interrupted') { onEnd?.(); return; }
    onError?.(e?.error || 'tts-error');
  };
  // Some browsers need voices to load async
  const voices = synth.getVoices();
  if (!voices.length) {
    const handler = () => {
      const v = pickVoice(lang);
      if (v) utterance.voice = v;
      synth.removeEventListener?.('voiceschanged', handler);
    };
    synth.addEventListener?.('voiceschanged', handler);
  }
  synth.speak(utterance);
  return utterance;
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
