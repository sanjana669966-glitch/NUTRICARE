import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Mic, Volume2 } from 'lucide-react';
import { Alert, BackButton, ErrorText, NextButton, ProgressBar, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { getQuestionKeys, getSector } from '../data/sectors';
import { findUrgentFlags } from '../utils/helpers';
import { parseYesNo } from '../services/assistantEngine';

export default function AssessmentPage() {
  const { t, language } = useTranslation();
  const { draft, updateDraft } = useApp();
  const assistant = useAssistant();
  const navigate = useNavigate();
  const sector = getSector(draft.sectorId);
  const keys = useMemo(() => getQuestionKeys(), []);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const lastReadRef = useRef('');
  const introSpokenRef = useRef(false);

  useEffect(() => {
    if (!sector) return;
    const firstUnanswered = keys.findIndex((key) => !draft.answers?.[key]);
    if (firstUnanswered >= 0) setIndex(firstUnanswered);
  }, [sector, keys, draft.answers]);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const answers = draft.answers || {};
  const currentKey = keys[index];
  const progress = Math.round((keys.filter((key) => answers[key]).length / keys.length) * 100);
  const urgentFlags = findUrgentFlags(id, answers, draft.additionalSymptoms);

  function setAnswer(value) {
    updateDraft({ answers: { ...answers, [currentKey]: value } });
    setError('');
  }

  function next() {
    if (!answers[currentKey]) {
      setError(t('assessment.validation'));
      return;
    }
    if (index < keys.length - 1) {
      setIndex((value) => value + 1);
      return;
    }
    const missing = keys.some((key) => !answers[key]);
    if (missing) {
      setError(t('assessment.validation'));
      return;
    }
    navigate('/suggestions');
  }

  const questionText = t(`sector.${id}.questions.${currentKey}`);
  const total = keys.length;

  function readCurrentQuestion() {
    const msg = `${t('assessment.questionLabel')} ${index + 1} ${t('common.of')} ${total}. ${questionText}. ${t('assessment.answerHint')}`;
    lastReadRef.current = msg;
    assistant.say(msg);
  }

  function handleVoiceAnswer(text) {
    const yn = parseYesNo(text);
    if (yn) {
      setAnswer(yn);
      const label = t(`assessment.${yn}`);
      assistant.say(t('assistant.assessmentAnswerRecorded', { value: label }));
      // move next after a short delay only if not last
      setTimeout(() => {
        if (index < keys.length - 1) {
          setIndex((v) => v + 1);
        } else {
          assistant.say(t('assistant.assessmentComplete'));
        }
      }, 700);
      return true;
    }
    // treat as extra symptoms
    if (text && text.trim().length > 1) {
      const existing = (draft.additionalSymptoms || '').trim();
      const nextVal = existing ? `${existing}\n- ${text.trim()}` : text.trim();
      updateDraft({ additionalSymptoms: nextVal });
      assistant.say(t('assistant.assessmentAnswerRecorded', { value: text.trim() }));
      return true;
    }
    assistant.say(t('assistant.noSpeech'));
    return true;
  }

  // register handler for global voice commands while on this page
  useEffect(() => {
    if (!assistant.enabled) return undefined;
    return assistant.registerHandler('/assessment', {
      suppressAutoExplain: true, // we'll read the specific question
      onUserText: async (text, intent) => {
        if (intent?.type === 'repeat') {
          readCurrentQuestion();
          return true;
        }
        if (intent?.type === 'next') {
          next();
          return true;
        }
        if (intent?.type === 'back') {
          if (index === 0) navigate('/sector-info');
          else setIndex((v) => v - 1);
          return true;
        }
        // yes/no/sometimes answer
        const yn = parseYesNo(text);
        if (yn) { handleVoiceAnswer(text); return true; }
        return false;
      },
      onFreeText: async (text) => {
        return handleVoiceAnswer(text);
      },
      goNext: async () => { next(); return { ok: true }; },
      changeField: async (field) => {
        if (['fullName','age','gender','weight'].includes(field)) {
          assistant.say(t('assistant.regIntro'));
          navigate('/');
          return;
        }
        assistant.say(t('assistant.unknownCommand'));
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.enabled, index, currentKey, draft.answers, draft.additionalSymptoms, language]);

  // auto-read question when enabled and question changes
  useEffect(() => {
    if (!assistant.enabled) return;
    const key = `${id}:${index}:${language}`;
    if (lastReadRef.current === key) return;
    const timer = setTimeout(() => {
      if (!assistant.enabled) return;
      lastReadRef.current = key;
      // The provider suppresses the generic page explanation here, so include
      // the page purpose on the first question of this visit.
      const intro = introSpokenRef.current ? '' : `${t('assistant.explainAssessment')} `;
      introSpokenRef.current = true;
      const msg = `${intro}${t('assessment.questionLabel')} ${index + 1} ${t('common.of')} ${total}. ${questionText}. ${t('assessment.answerHint')}`;
      assistant.say(msg);
    }, 500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant.enabled, id, index, language]);

  return (
    <div className="space-y-6">
      <SectionHeading kicker={t(`sector.${id}.title`)} title={t('assessment.title')} subtitle={t('assessment.subtitle')} />
      <Alert type="warning">{t('assessment.notice')}</Alert>
      {urgentFlags.length > 0 && (
        <div className="danger-notice" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="font-semibold">{t('assessment.emergencyBanner')}</p>
        </div>
      )}

      <div className="card p-5 sm:p-7">
        <ProgressBar value={progress} label={t('assessment.progressLabel')} />
        <div className="mt-6 flex items-center justify-between gap-3 text-sm font-bold text-slate-500">
          <span>{t('assessment.questionLabel')} {index + 1} {t('common.of')} {keys.length}</span>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-700">{progress}%</span>
        </div>

        <h2 className="mt-4 break-words text-xl font-extrabold leading-relaxed text-ink-900 sm:text-2xl">
          {t(`sector.${id}.questions.${currentKey}`)}
        </h2>
        <p className="mt-2 text-sm text-slate-500">{t('assessment.answerHint')}</p>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-brand-50/70 p-3">
          {assistant.enabled ? (
            <>
              <button type="button" onClick={readCurrentQuestion} className="btn-secondary !min-h-9 !px-3 !py-2 text-xs">
                <Volume2 size={14} aria-hidden="true" /> {t('assistant.replay')}
              </button>
              <button
                type="button"
                onClick={() => assistant.startListening({ onResult: (text) => handleVoiceAnswer(text) })}
                className="btn-primary !min-h-10 !px-4 !py-2 text-xs"
              >
                <Mic size={14} aria-hidden="true" /> {assistant.status === 'listening' ? t('assistant.listening') : t('assistant.micStart')}
              </button>
              <span className="text-xs text-slate-500">{t('assistant.assessmentIntro')}</span>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { assistant.toggleEnabled(true); assistant.startListening({ onResult: (text) => handleVoiceAnswer(text) }); }} className="btn-primary !min-h-10 !px-4 !py-2 text-xs">
                <Mic size={14} aria-hidden="true" /> {t('assistant.micStart')}
              </button>
              <span className="text-xs text-slate-500">{t('assistant.enableForVoice')}</span>
            </>
          )}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {['yes', 'sometimes', 'no'].map((value) => {
            const active = answers[currentKey] === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setAnswer(value)}
                className={`flex items-center justify-between rounded-2xl border px-4 py-4 text-start font-bold transition ${active ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-200' : 'border-slate-200 bg-white text-ink-700 hover:border-brand-300 hover:bg-brand-50/40'}`}
                aria-pressed={active}
              >
                <span>{t(`assessment.${value}`)}</span>
                {active && <CheckCircle2 size={18} className="text-brand-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <ErrorText>{error}</ErrorText>

        <div className="mt-8 border-t border-brand-100 pt-6">
          <label className="label" htmlFor="additionalSymptoms">{t('assessment.additionalTitle')}</label>
          <textarea
            id="additionalSymptoms"
            className="input min-h-32 resize-y"
            value={draft.additionalSymptoms || ''}
            onChange={(event) => updateDraft({ additionalSymptoms: event.target.value })}
            placeholder={t('assessment.additionalPlaceholder')}
            maxLength={1200}
          />
          <p className="mt-1.5 text-end text-xs text-slate-400">{(draft.additionalSymptoms || '').length} / 1200 {t('assessment.charCount')}</p>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <BackButton onClick={() => (index === 0 ? navigate('/sector-info') : setIndex((value) => value - 1))} label={index === 0 ? t('common.back') : t('assessment.previous')} />
        <NextButton onClick={next} label={index === keys.length - 1 ? t('assessment.finish') : t('assessment.next')} />
      </div>
    </div>
  );
}
