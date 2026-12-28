import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, LockKeyhole, Mic, ShieldCheck, Square, UserRound, Volume2 } from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { ErrorText, Alert } from './UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { isQuestionLike, parseGender, parseName, parseNumber, parseYesNo } from '../services/assistantEngine';

const initial = { fullName: '', age: '', gender: '', weight: '' };

export default function RegistrationForm() {
  const { t } = useTranslation();
  const { registerProfile, busy } = useApp();
  const assistant = useAssistant();
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [voiceStep, setVoiceStep] = useState(null); // null|name|age|gender|weight|confirm|done
  const [voicePrompt, setVoicePrompt] = useState('');
  const valuesRef = useRef(values);
  const stepRef = useRef(null);
  const applyRef = useRef(null);
  useEffect(() => { valuesRef.current = values; }, [values]);
  function updateVoiceStep(next) {
    setVoiceStep(next);
    stepRef.current = next; // sync ref so same-gesture speech results are handled
  }
  useEffect(() => { stepRef.current = voiceStep; }, [voiceStep]);

  const change = (field) => (event) => {
    const value = event.target.value;
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    // Manual edits must win over AI voice. If user manually picks gender while
    // voice is asking/confirming gender, cancel that voice step so it cannot
    // overwrite the manual choice.
    if (field === 'gender') {
      const step = stepRef.current;
      if (step === 'gender' || step === 'confirm:gender') {
        updateVoiceStep(null);
        setVoicePrompt('');
        try { assistant.stopListening?.(); } catch {}
      }
    }
  };

  function validate() {
    // Read from the ref so voice-triggered validation sees the latest values.
    const current = valuesRef.current;
    const next = {};
    const name = current.fullName.trim();
    const age = Number(current.age);
    const weight = Number(current.weight);
    if (!name) next.fullName = t('validation.nameRequired');
    else if (name.length < 2) next.fullName = t('validation.nameShort');
    if (!current.age) next.age = t('validation.ageRequired');
    else if (!Number.isInteger(age) || age < 1 || age > 120) next.age = t('validation.ageRange');
    if (!current.gender) next.gender = t('validation.genderRequired');
    if (!current.weight) next.weight = t('validation.weightRequired');
    else if (!Number.isFinite(weight) || weight < 2 || weight > 400) next.weight = t('validation.weightRange');
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function setField(field, value) {
    console.log('[NUTRICARE reg] setField', { field, value });
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function speakPrompt(text) {
    setVoicePrompt(text);
    assistant.say(text);
  }

  function startVoiceFill() {
    if (!assistant.enabled) assistant.toggleEnabled(true);
    assistant.markPageSeen('/');
    updateVoiceStep('name');
    speakPrompt(`${t('assistant.regIntro')} ${t('assistant.regName')}`);
  }

  function askFor(field) {
    updateVoiceStep(field);
    const map = { fullName: 'assistant.regName', age: 'assistant.regAge', gender: 'assistant.regGender', weight: 'assistant.regWeight' };
    speakPrompt(t(map[field]));
  }

  function confirmField(field, value, labelValue) {
    updateVoiceStep(`confirm:${field}`);
    const key = { fullName: 'assistant.regConfirmName', age: 'assistant.regConfirmAge', gender: 'assistant.regConfirmGender', weight: 'assistant.regConfirmWeight' }[field];
    speakPrompt(t(key, { value: labelValue ?? value }));
  }

  function applyVoiceResult(text) {
    const step = stepRef.current;
    console.log('[NUTRICARE reg] applyVoiceResult', { step, text });
    if (!step) return;
    if (step.startsWith('confirm:')) {
      const field = step.split(':')[1];
      const yn = parseYesNo(text);
      if (yn === 'yes') {
        const order = ['fullName', 'age', 'gender', 'weight'];
        const idx = order.indexOf(field);
        const next = order[idx + 1];
        if (next) askFor(next);
        else { updateVoiceStep('done'); speakPrompt(t('assistant.regDone')); }
      } else if (yn === 'no') {
        askFor(field);
      } else {
        speakPrompt(t('assistant.confirmYes') + ' / ' + t('assistant.confirmNo'));
      }
      return;
    }

    if (step === 'name' || step === 'fullName') {
      const name = parseName(text);
      if (!name || name.length < 2) { speakPrompt(t('assistant.regInvalidName')); return; }
      setField('fullName', name);
      confirmField('fullName', name, name);
      return;
    }
    if (step === 'age') {
      const age = parseNumber(text);
      if (!Number.isInteger(age) || age < 1 || age > 120) { speakPrompt(t('assistant.regInvalidAge')); return; }
      setField('age', String(age));
      confirmField('age', age, String(age));
      return;
    }
    if (step === 'gender') {
      const gender = parseGender(text, t);
      console.log('[NUTRICARE reg] gender parsed', { text, gender });
      if (!gender) { speakPrompt(t('assistant.regInvalidGender')); return; }
      setField('gender', gender);
      console.log('[NUTRICARE reg] gender set', { gender });
      const label = t(`home.${gender === 'prefer-not' ? 'preferNot' : gender}`);
      confirmField('gender', gender, label);
      return;
    }
    if (step === 'weight') {
      const weight = parseNumber(text);
      if (!Number.isFinite(weight) || weight < 2 || weight > 400) { speakPrompt(t('assistant.regInvalidWeight')); return; }
      setField('weight', String(weight));
      confirmField('weight', weight, String(weight));
      return;
    }
  }

  function listenForField() {
    if (!assistant.enabled) assistant.toggleEnabled(true);
    assistant.startListening({
      onResult: (text) => (applyRef.current || applyVoiceResult)(text),
    });
  }

  applyRef.current = applyVoiceResult;

  // register handler so global assistant commands can target this form
  useEffect(() => {
    if (!assistant.enabled) return undefined;
    return assistant.registerHandler('/', {
      suppressAutoExplain: true,
      onUserText: async (text, intent) => {
        // Never store a command or a spoken health question as a form value.
        const control = ['next', 'back', 'repeat', 'help', 'stop', 'pause', 'resume', 'slow', 'skip', 'change_language', 'change_field'];
        if (control.includes(intent?.type)) return false;
        if (intent?.type === 'health_general' && isQuestionLike(text)) return false;
        if (stepRef.current) { (applyRef.current || applyVoiceResult)(text); return true; }
        // If no guided step is active yet, start the guided flow on any normal reply.
        if (!stepRef.current) { startVoiceFill(); return true; }
        return false;
      },
      onFreeText: async (text) => {
        if (stepRef.current) { (applyRef.current || applyVoiceResult)(text); return true; }
        return false;
      },
      changeField: async (field) => {
        const map = { fullName: 'fullName', age: 'age', gender: 'gender', weight: 'weight' };
        if (map[field]) askFor(map[field]);
      },
      goNext: async () => {
        // Never submit until every spoken field has been confirmed by the user.
        if (stepRef.current !== 'done') {
          if (!stepRef.current) startVoiceFill();
          return { ok: false, message: t('assistant.commandCannotGoNext') };
        }
        const ok = await submitVoice();
        return { ok, message: ok ? undefined : t('assistant.commandCannotGoNext') };
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.enabled, assistant.registerHandler, t]);

  // Auto-guide on Home when assistant is enabled: welcome + ask name/age/gender/weight one by one.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!assistant.enabled) { autoStartedRef.current = false; return; }
    if (autoStartedRef.current) return;
    if (stepRef.current) return;
    // Don't restart if user already filled/confirmed.
    if (voiceStep === 'done') return;
    autoStartedRef.current = true;
    const timer = setTimeout(() => {
      if (!assistant.enabled) return;
      if (stepRef.current) return;
      // Mark page as seen so provider won't double-explain (handler also suppresses).
      assistant.markPageSeen('/');
      updateVoiceStep('name');
      const msg = [t('assistant.welcome'), t('assistant.explainHome'), t('assistant.regIntro'), t('assistant.regName')].join(' ');
      setVoicePrompt(msg);
      assistant.say(msg, { notifyUnsupported: true });
    }, 350);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.enabled]);

  async function submitVoice() {
    if (!validate()) return false;
    return submitImpl();
  }

  async function submitImpl() {
    const ok = await registerProfile({
      fullName: valuesRef.current.fullName.trim(),
      age: Number(valuesRef.current.age),
      gender: valuesRef.current.gender,
      weight: Number(valuesRef.current.weight),
      language: undefined,
    });
    if (ok) navigate('/dashboard');
    return ok;
  }

  async function submit(event) {
    event.preventDefault();
    if (!validate()) return;
    await submitImpl();
  }

  return (
    <div className="card p-5 sm:p-7" id="register">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="section-kicker mb-1">NUTRICARE</p>
          <h2 className="text-xl font-extrabold text-ink-900 sm:text-2xl">{t('home.registerTitle')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('home.registerSubtitle')}</p>
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <UserRound size={21} aria-hidden="true" />
        </span>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand-50/70 p-3">
        <span className="text-xs font-bold text-brand-900">{t('nav.language')}</span>
        <LanguageSelector variant="hero" />
      </div>

      <div className="mb-5 rounded-2xl border border-brand-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-ink-900">{t('assistant.title')}</p>
            <p className="text-xs text-slate-500">
              {assistant.enabled
                ? (voicePrompt || t('assistant.regIntro'))
                : t('assistant.enableForVoice')}
            </p>
            {assistant.enabled && (
              <p className="mt-1 text-[11px] font-semibold text-brand-700">
                {assistant.status === 'listening' ? t('assistant.listening') : assistant.status === 'processing' ? t('assistant.thinking') : assistant.status === 'speaking' ? t('assistant.speaking') : t('assistant.ready')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!assistant.enabled ? (
              <button type="button" onClick={startVoiceFill} className="btn-primary !min-h-10 !px-4 !py-2 text-xs">
                <Mic size={15} aria-hidden="true" /> {t('assistant.micStart')}
              </button>
            ) : (
              <>
                <button type="button" onClick={startVoiceFill} className="btn-secondary !min-h-9 !px-3 !py-2 text-xs">
                  <Volume2 size={14} aria-hidden="true" /> {t('assistant.replay')}
                </button>
                <button type="button" onClick={listenForField} className="btn-primary !min-h-10 !px-4 !py-2 text-xs" aria-label={t('assistant.micStart')}>
                  <Mic size={15} aria-hidden="true" /> {assistant.status === 'listening' ? t('assistant.listening') : t('assistant.micStart')}
                </button>
                <button type="button" onClick={() => { assistant.stop(); updateVoiceStep(null); setVoicePrompt(t('assistant.regCancelled')); }} className="btn-secondary !min-h-9 !px-3 !py-2 text-xs">
                  <Square size={14} aria-hidden="true" /> {t('assistant.stop')}
                </button>
              </>
            )}
          </div>
        </div>
        {assistant.error && assistant.enabled && (
          <p className="mt-2 text-xs text-amber-700" role="status">{assistant.error}</p>
        )}
        {voiceStep?.startsWith('confirm:') && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => applyVoiceResult('yes')} className="btn-primary !min-h-9 !px-3 !py-2 text-xs">{t('assistant.confirmYes')}</button>
            <button type="button" onClick={() => applyVoiceResult('no')} className="btn-secondary !min-h-9 !px-3 !py-2 text-xs">{t('assistant.confirmNo')}</button>
          </div>
        )}
      </div>

      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="fullName">{t('home.fullName')} <span className="text-red-500">*</span></label>
          <input id="fullName" className="input" value={values.fullName} onChange={change('fullName')} placeholder={t('home.fullNamePlaceholder')} autoComplete="name" aria-invalid={Boolean(errors.fullName)} />
          <ErrorText>{errors.fullName}</ErrorText>
        </div>

        <div>
          <label className="label" htmlFor="age">{t('home.age')} <span className="text-red-500">*</span></label>
          <input id="age" className="input" type="number" inputMode="numeric" min="1" max="120" value={values.age} onChange={change('age')} placeholder={t('home.agePlaceholder')} aria-invalid={Boolean(errors.age)} />
          <ErrorText>{errors.age}</ErrorText>
        </div>

        <div>
          <label className="label" htmlFor="weight">{t('home.weight')} <span className="text-red-500">*</span></label>
          <input id="weight" className="input" type="number" inputMode="decimal" min="2" max="400" step="0.1" value={values.weight} onChange={change('weight')} placeholder={t('home.weightPlaceholder')} aria-invalid={Boolean(errors.weight)} />
          <ErrorText>{errors.weight}</ErrorText>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="gender">{t('home.gender')} <span className="text-red-500">*</span></label>
          <select id="gender" className="input" value={values.gender} onChange={change('gender')} aria-invalid={Boolean(errors.gender)}>
            <option value="">{t('home.genderPlaceholder')}</option>
            <option value="male">{t('home.male')}</option>
            <option value="female">{t('home.female')}</option>
            <option value="other">{t('home.other')}</option>
            <option value="prefer-not">{t('home.preferNot')}</option>
          </select>
          <ErrorText>{errors.gender}</ErrorText>
        </div>

        <button type="submit" disabled={busy} className="btn-primary sm:col-span-2 w-full text-sm sm:text-base">
          {busy ? t('common.loading') : t('home.continueBtn')}
          {!busy && <ArrowRight size={17} className={t('meta.appName') ? '' : ''} aria-hidden="true" />}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-brand-100 pt-4 text-sm">
        <p className="text-slate-600">
          {t('home.haveAccount')} <Link to="/login" className="font-bold text-brand-700 underline-offset-2 hover:underline">{t('home.loginNow')}</Link>
        </p>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <LockKeyhole size={13} aria-hidden="true" /> {t('home.trust3')}
        </span>
      </div>

      <Alert type="info" className="mt-4 text-xs">
        <span className="flex items-start gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> {t('home.demoHint')}</span>
      </Alert>
    </div>
  );
}
