import { Check } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { cn } from '../utils/helpers';

const STEPS = [
  { path: '/dashboard', key: 'nav.dashboard' },
  { path: '/sectors', key: 'sectors.stepLabel' },
  { path: '/sector-info', key: 'nav.progress' },
  { path: '/assessment', key: 'assessment.questionLabel' },
  { path: '/suggestions', key: 'suggestions.dietTitle' },
  { path: '/doctor', key: 'nav.report' },
  { path: '/report', key: 'report.title' },
];

export default function StepProgress() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = STEPS.findIndex((step) => step.path === pathname);
  if (current < 0) return null;

  return (
    <div className="no-print mb-7 rounded-2xl border border-brand-100 bg-white/80 p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between text-[11px] font-bold text-slate-500">
        <span>{t('nav.progress')}</span>
        <span>{t('common.step')} {current + 1} {t('common.of')} {STEPS.length}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {STEPS.map((step, index) => (
          <button
            key={step.path}
            type="button"
            onClick={() => index <= current && navigate(step.path)}
            disabled={index > current}
            title={t(step.key)}
            aria-label={t(step.key)}
            aria-current={index === current ? 'step' : undefined}
            className={cn(
              'flex h-11 min-w-0 flex-1 items-center rounded-full transition-all duration-300',
              index <= current ? 'cursor-pointer' : 'cursor-default',
            )}
          >
            <span
              className={cn(
                'h-2.5 w-full rounded-full',
                index < current ? 'bg-brand-500' : index === current ? 'bg-brand-700' : 'bg-brand-100',
              )}
            />
            <span className="sr-only">{index < current ? <Check size={10} /> : null}{t(step.key)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
