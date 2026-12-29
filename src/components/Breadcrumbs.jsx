import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

const LABELS = {
  '/': 'nav.home',
  '/login': 'nav.login',
  '/dashboard': 'nav.dashboard',
  '/scanner': 'nav.scanner',
  '/fitness': 'nav.fitness',
  '/sectors': 'nav.sectors',
  '/sector-info': 'sectors.title',
  '/assessment': 'assessment.title',
  '/suggestions': 'suggestions.title',
  '/doctor': 'doctor.title',
  '/report': 'report.title',
  '/history': 'nav.history',
};

export default function Breadcrumbs() {
  const { t, dir } = useTranslation();
  const { pathname } = useLocation();
  const Chevron = dir === 'rtl' ? (props) => <ChevronRight {...props} className="rotate-180" /> : ChevronRight;

  return (
    <nav aria-label="Breadcrumb" className="no-print mb-4 flex min-w-0 flex-wrap items-center gap-1 text-xs font-semibold text-slate-500">
      <Link to="/" className="flex min-h-10 items-center gap-1 rounded-full px-2 py-1 transition hover:bg-brand-50 hover:text-brand-700">
        <Home size={13} aria-hidden="true" /> {t('nav.home')}
      </Link>
      {pathname !== '/' && (
        <>
          <Chevron size={13} aria-hidden="true" />
          <span className="flex min-h-10 items-center break-words rounded-full bg-brand-50 px-2.5 py-1 text-brand-700">{t(LABELS[pathname] || 'nav.dashboard')}</span>
        </>
      )}
    </nav>
  );
}
