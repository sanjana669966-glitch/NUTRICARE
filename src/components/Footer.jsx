import { Link } from 'react-router-dom';
import { Activity, HeartPulse, PhoneCall } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="no-print mt-auto border-t border-brand-100 bg-white">
      <div className="container-page grid gap-8 py-10 md:grid-cols-3">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Activity size={19} /></span>
            <span className="text-base font-extrabold text-brand-800">NUTRICARE</span>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-600">{t('footer.aboutText')}</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-ink-900">{t('footer.quickLinks')}</h3>
          <ul className="grid gap-2 text-sm text-slate-600">
            <li><Link className="inline-flex min-h-10 items-center break-words hover:text-brand-700" to="/dashboard">{t('nav.dashboard')}</Link></li>
            <li><Link className="inline-flex min-h-10 items-center break-words hover:text-brand-700" to="/scanner">{t('nav.scanner')}</Link></li>
            <li><Link className="inline-flex min-h-10 items-center break-words hover:text-brand-700" to="/fitness">{t('nav.fitness')}</Link></li>
            <li><Link className="inline-flex min-h-10 items-center break-words hover:text-brand-700" to="/sectors">{t('nav.sectors')}</Link></li>
            <li><Link className="inline-flex min-h-10 items-center break-words hover:text-brand-700" to="/history">{t('nav.history')}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-ink-900">{t('common.important')}</h3>
          <p className="flex items-start gap-2 text-sm leading-relaxed text-slate-600">
            <HeartPulse size={17} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
            {t('footer.disclaimer')}
          </p>
          <p className="mt-3 inline-flex min-h-10 max-w-full items-center gap-2 break-words rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
            <PhoneCall size={14} aria-hidden="true" /> {t('footer.emergencyLine')}
          </p>
        </div>
      </div>
      <div className="border-t border-brand-100 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} NUTRICARE. {t('footer.rights')} {t('footer.madeFor')}
      </div>
    </footer>
  );
}
