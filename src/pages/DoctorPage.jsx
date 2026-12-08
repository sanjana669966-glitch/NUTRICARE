import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, ClipboardCheck, PhoneCall, Stethoscope, TestTube2 } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, BackButton, NextButton, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { getSector } from '../data/sectors';
import { IMAGES } from '../data/images';
import { buildDoctorGuidance, findUrgentFlags } from '../utils/helpers';

export default function DoctorPage() {
  const { t } = useTranslation();
  const { draft } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const sector = getSector(draft.sectorId);

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/doctor', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        if (intent?.type === 'repeat') { assistant.say([t('assistant.explainDoctor'), t('assistant.howDoctor')].join(' ')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  const guidance = buildDoctorGuidance(t, id);
  const urgent = findUrgentFlags(id, draft.answers, draft.additionalSymptoms).length > 0;

  return (
    <div className="space-y-7">
      <SectionHeading kicker={t(`sector.${id}.title`)} title={t('doctor.title')} subtitle={t('doctor.subtitle')} />

      {urgent && (
        <div className="danger-notice" role="alert">
          <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-extrabold">{t('doctor.emergencyTitle')}</p>
            <p className="mt-1">{t('doctor.emergencyText')}</p>
            <p className="mt-2 inline-flex max-w-full items-start gap-1.5 break-words rounded-2xl bg-red-100 px-3 py-2 font-bold"><PhoneCall size={14} className="mt-0.5 shrink-0" /> {t('doctor.emergencyNumbers')}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4">
          <article className="card p-5">
            <div className="mb-3 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Stethoscope size={20} /></span><h2 className="text-lg font-extrabold text-ink-900">{t('doctor.specialistTitle')}</h2></div>
            <p className="text-sm font-bold text-brand-800">{guidance.specialists}</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{guidance.why}</p>
          </article>

          <article className="card p-5">
            <div className="mb-3 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-50 text-sky-700"><TestTube2 size={20} /></span><h2 className="text-lg font-extrabold text-ink-900">{t('doctor.testsTitle')}</h2></div>
            <p className="text-sm leading-relaxed text-slate-700">{guidance.tests}</p>
          </article>

          <article className="card p-5">
            <div className="mb-3 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-amber-700"><ClipboardCheck size={20} /></span><h2 className="text-lg font-extrabold text-ink-900">{t('doctor.prepareTitle')}</h2></div>
            <p className="text-sm leading-relaxed text-slate-700">{guidance.prepare}</p>
          </article>
        </div>

        <div className="space-y-4">
          <SmartImage src={IMAGES.doctor} fallback={IMAGES.doctorFallback} alt={t('doctor.title')} className="h-56 rounded-[2rem] shadow-soft" />
          <div className="card p-5 space-y-3 text-sm">
            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-900"><p className="font-bold flex items-center gap-2"><CalendarClock size={16} /> {t('doctor.routineTitle')}</p><p className="mt-1">{t('doctor.routineText')}</p></div>
            <div className="rounded-2xl bg-amber-50 p-3 text-amber-900"><p className="font-bold flex items-center gap-2"><AlertTriangle size={16} /> {t('doctor.promptTitle')}</p><p className="mt-1">{t('doctor.promptText')}</p></div>
            <div className="rounded-2xl bg-red-50 p-3 text-red-900"><p className="font-bold flex items-center gap-2"><PhoneCall size={16} /> {t('doctor.emergencyTitle')}</p><p className="mt-1">{t('doctor.emergencyText')}</p></div>
          </div>
        </div>
      </div>

      <Alert type="danger">{t('doctor.disclaimer')}</Alert>
      <Alert type="warning">{t('doctor.neverDiagnose')}</Alert>

      <div className="flex flex-wrap justify-between gap-3">
        <BackButton onClick={() => navigate('/suggestions')} label={t('doctor.backSuggestions')} />
        <NextButton onClick={() => navigate('/report')} label={t('doctor.nextReport')} />
      </div>
    </div>
  );
}
