import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
      <span className="grid h-20 w-20 place-items-center rounded-3xl bg-brand-50 text-brand-600"><Compass size={38} /></span>
      <h1 className="mt-5 text-3xl font-extrabold text-ink-900">404</h1>
      <p className="mt-2 text-slate-600">{t('common.error')}</p>
      <Link to="/" className="btn-primary mt-6">{t('nav.home')}</Link>
    </div>
  );
}
