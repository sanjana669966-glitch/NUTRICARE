import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CheckCircle2, WifiOff, XCircle } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import Breadcrumbs from './Breadcrumbs';
import StepProgress from './StepProgress';
import AssistantWidget from './AssistantWidget';
import { Alert } from './UI';
import { useApp } from '../hooks/useApp';
import { useTranslation } from '../hooks/useTranslation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  const Icon = toast.type === 'error' ? XCircle : CheckCircle2;
  return (
    <div
      role="status"
      className={`no-print fixed bottom-5 end-5 z-[60] flex min-w-0 max-w-[calc(100vw-2.5rem)] items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-soft animate-fade-up ${toast.type === 'error' ? 'bg-red-600 text-white' : 'bg-brand-700 text-white'}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{toast.message}</span>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { user, dataError, refreshData } = useApp();
  const online = useOnlineStatus();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-[radial-gradient(circle_at_top_right,#dcfce7,transparent_38%),radial-gradient(circle_at_bottom_left,#f0fdf4,transparent_34%)]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="container-page min-w-0 flex-1 py-6 sm:py-8">
        {!online && (
          <Alert type="warning" className="mb-4 break-words">
            <p className="flex items-start gap-2 font-bold"><WifiOff size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> {t('common.offline')}</p>
          </Alert>
        )}
        {online && dataError && (
          <Alert type="warning" className="mb-4 break-words">
            <p className="font-bold">{t('common.dataError')}</p>
            <button type="button" onClick={() => refreshData(user)} className="btn-secondary mt-3 min-h-10 px-4 py-2 text-xs">
              {t('common.tryAgain')}
            </button>
          </Alert>
        )}
        <Breadcrumbs />
        <StepProgress />
        <Outlet />
      </main>
      <Footer />
      <AssistantWidget />
      <Toast />
    </div>
  );
}
