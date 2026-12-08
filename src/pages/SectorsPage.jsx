import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { SECTORS } from '../data/sectors';
import { IMAGES } from '../data/images';

export default function SectorsPage() {
  const { t } = useTranslation();
  const { draft, updateDraft } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();

  function select(id) {
    updateDraft({ sectorId: id, answers: {}, additionalSymptoms: '' });
    navigate('/sector-info');
  }

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/sectors', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        if (intent?.type === 'repeat') {
          const names = SECTORS.map((sec) => t(`sector.${sec.id}.title`)).join(', ');
          assistant.say([t('assistant.explainSectors'), t('assistant.sectorListVoice'), names + '.'].join(' '));
          return true;
        }
        return false; // let provider handle sector name matching/confirmation
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  return (
    <div className="space-y-8">
      <SectionHeading kicker={t('sectors.stepLabel')} title={t('sectors.title')} subtitle={t('sectors.subtitle')} />
      <Alert type="info">{t('sectors.disclaimer')}</Alert>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {SECTORS.map((sector) => {
          const selected = draft.sectorId === sector.id;
          return (
            <article key={sector.id} className={`card card-hover flex flex-col overflow-hidden ${selected ? 'ring-4 ring-brand-200 border-brand-400' : ''}`}>
              <SmartImage src={sector.image} fallback={IMAGES.heroFallback} alt={t(`sector.${sector.id}.title`)} className="h-44" />
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <span className={`pill ring-1 ${sector.accent}`}>{t('nav.sectors')}</span>
                  {selected && <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-700"><CheckCircle2 size={14} /> {t('sectors.selected')}</span>}
                </div>
                <h2 className="text-xl font-extrabold text-ink-900">{t(`sector.${sector.id}.title`)}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{t(`sector.${sector.id}.intro`)}</p>
                <button type="button" onClick={() => select(sector.id)} className="btn-primary mt-5 w-full">
                  {t('sectors.explore')} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
