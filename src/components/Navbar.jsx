import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Activity, ArrowUpRight, Dumbbell, FileText, History, LayoutDashboard, LogOut, Menu, ScanLine, X } from 'lucide-react';
import LanguageSelector from './LanguageSelector';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { cn } from '../utils/helpers';

const LINKS = [
  { path: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard },
  { path: '/scanner', key: 'nav.scanner', icon: ScanLine },
  { path: '/fitness', key: 'nav.fitness', icon: Dumbbell },
  { path: '/sectors', key: 'nav.sectors', icon: Activity },
  { path: '/history', key: 'nav.history', icon: History },
  { path: '/report', key: 'nav.report', icon: FileText },
];

export default function Navbar() {
  const { t } = useTranslation();
  const { user, profile, logout, demoMode } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const linkClass = ({ isActive }) =>
    cn(
      'flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition',
      isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-700 hover:bg-brand-50 hover:text-brand-700',
    );

  return (
    <header className="sticky top-0 z-40 border-b border-brand-100/80 bg-white/90 backdrop-blur-xl no-print">
      <div className="container-page flex h-[68px] min-w-0 items-center justify-between gap-2 sm:h-[72px] sm:gap-3">
        <Link to="/" className="flex min-w-0 items-center gap-1.5 sm:shrink-0 sm:gap-2.5" aria-label={t('meta.appName')}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white shadow-[0_6px_16px_-6px_rgba(22,163,74,0.9)] sm:h-10 sm:w-10">
            <Activity size={22} strokeWidth={2.6} aria-hidden="true" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block max-w-[5.5rem] truncate text-sm font-extrabold tracking-tight text-brand-800 sm:max-w-none sm:text-base">NUTRICARE</span>
            <span className="hidden text-[10px] font-semibold text-slate-500 sm:block">Your Health, Your Nutrition</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {LINKS.map((link) => (
            <NavLink key={link.path} to={link.path} className={linkClass}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {demoMode && (
            <span className="hidden rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 md:inline">
              {t('nav.demoMode')}
            </span>
          )}
          <LanguageSelector />
          {user ? (
            <button
              type="button"
              onClick={logout}
              className="hidden min-h-10 items-center gap-1.5 rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold text-ink-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:flex"
              title={profile?.fullName || t('nav.guest')}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>{t('nav.logout')}</span>
            </button>
          ) : (
            <Link to="/login" className="btn-primary hidden px-4 py-2 text-xs sm:inline-flex">
              {t('nav.login')} <ArrowUpRight size={15} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="grid h-10 w-10 place-items-center rounded-full border border-brand-200 text-brand-700 lg:hidden"
            aria-label={menuOpen ? t('common.close') : t('nav.menu')}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-brand-100 bg-white px-4 py-3 lg:hidden" aria-label="Mobile">
          <div className="mx-auto grid max-w-7xl gap-1 sm:grid-cols-2">
            {LINKS.map((link) => (
              <NavLink key={link.path} to={link.path} className={linkClass}>
                <link.icon size={16} aria-hidden="true" /> {t(link.key)}
              </NavLink>
            ))}
            {user ? (
              <button type="button" onClick={logout} className={cn(linkClass({ isActive: false }), 'justify-start')}>
                <LogOut size={16} /> {t('nav.logout')}
              </button>
            ) : (
              <NavLink to="/login" className={linkClass}>
                {t('nav.login')}
              </NavLink>
            )}
          </div>
          {profile?.fullName && (
            <p className="mx-auto mt-2 max-w-7xl break-words text-xs text-slate-500">
              {t('nav.signedInAs')}: <strong>{profile.fullName}</strong>
            </p>
          )}
        </nav>
      )}
    </header>
  );
}
