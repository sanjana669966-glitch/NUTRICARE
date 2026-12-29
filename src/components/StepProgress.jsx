import { Check } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { cn } from '../utils/helpers';

// Eight-step NUTRICARE journey. Step 6 is Physical Health & Fitness, Step 7 is
// Dietary Suggestions, and Step 8 is the Dashboard.
const STEPS = [
  { path: '/', key: 'nav.registration' },
  { path: '/dashboard', key: 'nav.healthHistory', navigable: false },
  { path: '/scanner', key: 'nav.scanner' },
  { path: '/sectors', key: 'nav.sectors' },
  { path: '/assessment', key: 'assessment.questionLabel' },
  { path: '/fitness', key: 'nav.fitness' },
  { path: '/suggestions', key: 'suggestions.dietTitle' },
  { path: '/dashboard', key: 'nav.dashboard' },
];

function currentStepIndex(pathname) {
  if (pathname === '/') return 0;
  if (pathname === '/scanner') return 2;
  if (pathname === '/sectors' || pathname === '/sector-info') return 3;
  if (pathname === '/assessment' || pathname === '/doctor' || pathname === '/report') return 4;
  if (pathname === '/fitness') return 5;
  if (pathname === '/suggestions') return 6;
  if (pathname === '/dashboard' || pathname === '/history') return 7;
  return -1;
}

export default function StepProgress() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = currentStepIndex(pathname);
  if (current < 0) return null;

  return (
    <div className="no-print mb-7 rounded-2xl border border-brand-100 bg-white/80 p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
        <span className="flex min-w-0 items-center gap-2">
          <span>{t('nav.progress')}</span>
          <span className="truncate text-brand-800">{t(STEPS[current].key)}</span>
        </span>
        <span>{t('common.step')} {current + 1} {t('common.of')} {STEPS.length}</span>
      </div>
      <div className="flex items-center gap-1.5">
        {STEPS.map((step, index) => {
          const clickable = index <= current && step.navigable !== false;
          return (
            <button
              key={`${step.path}-${index}`}
              type="button"
              onClick={() => clickable && navigate(step.path)}
              disabled={!clickable}
              title={t(step.key)}
              aria-label={t(step.key)}
              aria-current={index === current ? 'step' : undefined}
              className={cn(
                'flex h-11 min-w-0 flex-1 items-center rounded-full transition-all duration-300',
                clickable ? 'cursor-pointer' : 'cursor-default',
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
          );
        })}
      </div>
    </div>
  );
}
