import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, Apple, HeartPulse, Info, ShieldCheck, Stethoscope, TriangleAlert } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, BackButton, NextButton, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { getSector } from '../data/sectors';
import { IMAGES } from '../data/images';

function InfoBlock({ icon: Icon, title, text, tone = 'bg-brand-50 text-brand-700' }) {
  return (
    <article className="card p-5">
      <div className="mb-3 flex items-center gap-3">
        <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tone}`}><Icon size={20} aria-hidden="true" /></span>
        <h3 className="text-base font-extrabold text-ink-900">{title}</h3>
      </div>
      <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">{text}</p>
    </article>
  );
}

export default function SectorInfoPage() {
  const { t } = useTranslation();
  const { draft } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const sector = getSector(draft.sectorId);

  useEffect(() => {
    if (!assistant?.enabled || !sector) return undefined;
    const id = sector.id;
    assistant.markPageSeen('/sector-info');
    const title = t(`sector.${id}.title`);
    const intro = t(`sector.${id}.intro`);
    const def = t(`sector.${id}.definition`);
    const symptoms = t(`sector.${id}.symptoms`);
    const prevent = t(`sector.${id}.prevention`);
    const msg = [t('assistant.explainSectorInfo'), title + '.', intro, def, t('info.symptomsTitle') + ': ' + symptoms, t('info.preventionTitle') + ': ' + prevent, t('assistant.howSectorInfo')].join(' ');
    const timer = setTimeout(() => { if (assistant?.enabled) assistant.say(msg, { notifyUnsupported: true }); }, 300);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, sector?.id, t]);

  useEffect(() => {
    if (!assistant?.enabled || !sector) return undefined;
    const id = sector.id;
    return assistant.registerHandler('/sector-info', {
      suppressAutoExplain: true,
      onUserText: async (text, intent) => {
        if (intent?.type === 'repeat') {
          const title = t(`sector.${id}.title`);
          const intro = t(`sector.${id}.intro`);
          const def = t(`sector.${id}.definition`);
          assistant.say([title + '.', intro, def, t('assistant.howSectorInfo')].join(' '));
          return true;
        }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, sector?.id, t]);

  if (!sector) return <Navigate to="/sectors" replace />;

  const id = sector.id;
  return (
    <div className="space-y-7">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-center">
        <div>
          <p className="section-kicker mb-2">{t('sectors.stepLabel')}</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">{t(`sector.${id}.title`)}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">{t(`sector.${id}.intro`)}</p>
          <Alert type="info" className="mt-4">{t('info.notice')}</Alert>
        </div>
        <SmartImage src={sector.image} fallback={IMAGES.heroFallback} alt={t('info.illustrationAlt')} className="h-64 rounded-[2rem] shadow-soft" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <InfoBlock icon={Info} title={t('info.definitionTitle')} text={t(`sector.${id}.definition`)} />
        <InfoBlock icon={TriangleAlert} title={t('info.causesTitle')} text={t(`sector.${id}.causes`)} tone="bg-amber-50 text-amber-700" />
        <InfoBlock icon={HeartPulse} title={t('info.symptomsTitle')} text={t(`sector.${id}.symptoms`)} tone="bg-rose-50 text-rose-700" />
        <InfoBlock icon={AlertTriangle} title={t('info.effectsTitle')} text={t(`sector.${id}.effects`)} tone="bg-violet-50 text-violet-700" />
        <InfoBlock icon={TriangleAlert} title={t('info.complicationsTitle')} text={t(`sector.${id}.complications`)} tone="bg-red-50 text-red-700" />
        <InfoBlock icon={ShieldCheck} title={t('info.preventionTitle')} text={t(`sector.${id}.prevention`)} tone="bg-emerald-50 text-emerald-700" />
        <InfoBlock icon={Apple} title={t('info.foodsTitle')} text={t(`sector.${id}.helpfulFoods`)} tone="bg-lime-50 text-lime-700" />
        <InfoBlock icon={Stethoscope} title={t('info.doctorTitle')} text={t(`sector.${id}.doctorWhen`)} tone="bg-sky-50 text-sky-700" />
      </div>

      <div className="card overflow-hidden p-0">
        <div className="grid md:grid-cols-[220px_1fr]">
          <SmartImage src={IMAGES.fruits} fallback={IMAGES.heroFallback} alt={t('info.illustrationAlt')} className="h-44 md:h-full" />
          <div className="p-5">
            <h3 className="text-base font-extrabold text-ink-900">{t('info.readNext')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('assessment.subtitle')}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <BackButton onClick={() => navigate('/sectors')} />
        <NextButton onClick={() => navigate('/assessment')} label={t('assessment.title')} />
      </div>
    </div>
  );
}
