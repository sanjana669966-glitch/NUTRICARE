import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, Dumbbell, History, Leaf, ScanLine, Sparkles, UserCircle2 } from 'lucide-react';
import SmartImage from '../components/SmartImage';
import { Alert, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { IMAGES } from '../data/images';
import { formatDate } from '../utils/helpers';

export default function DashboardPage() {
  const { t, language } = useTranslation();
  const { profile, assessments, uploads, demoMode } = useApp();
  const gender = profile?.gender ? t(`home.${profile.gender === 'prefer-not' ? 'preferNot' : profile.gender}`) : '—';
  const recent = [
    ...assessments.slice(0, 3).map((item) => ({ ...item, kind: 'assessment' })),
    ...uploads.slice(0, 2).map((item) => ({ ...item, kind: 'upload' })),
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4);

  const tips = [t('dashboard.tip1'), t('dashboard.tip2'), t('dashboard.tip3')];

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-500 p-6 text-white shadow-soft sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-brand-100">NUTRICARE</p>
            <h1 className="mt-2 break-words text-3xl font-extrabold sm:text-4xl">
              {t('dashboard.greeting')}, {profile?.fullName?.split(' ')[0] || t('nav.guest')}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-brand-50 sm:text-base">{t('dashboard.subtitle')}</p>
            {demoMode && <span className="mt-4 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold">{t('dashboard.demoBadge')}</span>}
          </div>
          <SmartImage src={IMAGES.hero} fallback={IMAGES.heroFallback} alt={t('home.heroAlt')} className="h-48 w-full rounded-3xl shadow-xl sm:h-56 lg:h-full lg:min-h-64" priority sizes="(max-width: 1024px) 100vw, 40vw" />
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <Link to="/history" className="card card-hover group p-6">
          <span className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-violet-50 p-3 text-violet-700"><History size={24} aria-hidden="true" /></span>
          <h2 className="mt-4 text-xl font-extrabold text-ink-900">{t('dashboard.historyCardTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('dashboard.historyCardText')}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 group-hover:gap-2.5 transition-all">
            {t('dashboard.openHistory')} <ArrowRight size={16} />
          </span>
        </Link>
        <Link to="/scanner" className="card card-hover group p-6">
          <span className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-sky-50 p-3 text-sky-700"><ScanLine size={24} aria-hidden="true" /></span>
          <h2 className="mt-4 text-xl font-extrabold text-ink-900">{t('dashboard.scannerCardTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('dashboard.scannerCardText')}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 group-hover:gap-2.5 transition-all">
            {t('dashboard.openScanner')} <ArrowRight size={16} />
          </span>
        </Link>
      </section>

      <section className="card overflow-hidden p-0">
        <div className="grid md:grid-cols-[1fr_280px]">
          <div className="p-6 sm:p-8">
            <SectionHeading kicker={t('nav.sectors')} title={t('dashboard.nextTitle')} subtitle={t('dashboard.nextText')} />
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/sectors" className="btn-primary">{t('dashboard.nextButton')} <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link to="/fitness" className="btn-secondary"><Dumbbell size={17} aria-hidden="true" /> {t('nav.fitness')}</Link>
            </div>
          </div>
          <SmartImage src={IMAGES.fruits} fallback={IMAGES.heroFallback} alt={t('home.heroAlt')} className="h-48 w-full md:h-full md:min-h-56" sizes="(max-width: 768px) 100vw, 280px" />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-6">
          <div className="mb-4 flex items-center gap-2 text-brand-700">
            <UserCircle2 size={20} aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink-900">{t('dashboard.profileTitle')}</h2>
          </div>
          <dl className="grid gap-3 text-sm">
            {[
              [t('dashboard.profileName'), profile?.fullName],
              [t('dashboard.profileAge'), profile?.age ? `${profile.age}` : '—'],
              [t('dashboard.profileGender'), gender],
              [t('dashboard.profileWeight'), profile?.weight ? `${profile.weight} kg` : '—'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 rounded-xl bg-brand-50/60 px-3 py-2.5">
                <dt className="font-semibold text-slate-500">{label}</dt>
                <dd className="break-words font-bold text-ink-900 text-end">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2 text-brand-700">
            <Sparkles size={20} aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink-900">{t('dashboard.quickTips')}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {tips.map((tip, index) => {
              const icons = [Droplets, Leaf, Sparkles];
              const Icon = icons[index];
              return (
                <div key={index} className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 text-sm leading-relaxed text-slate-700">
                  <Icon size={18} className="mb-2 text-brand-600" aria-hidden="true" /> {tip}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="card p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink-900">{t('dashboard.recentTitle')}</h2>
          <Link to="/history" className="text-sm font-bold text-brand-700 hover:underline">{t('dashboard.viewAll')}</Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-slate-500">{t('dashboard.noRecent')}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {recent.map((item) => (
              <div key={`${item.kind}-${item.id}`} className="rounded-2xl border border-brand-100 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-brand-600">
                  {item.kind === 'assessment' ? t('nav.report') : t('nav.scanner')}
                </p>
                <p className="mt-1 break-words font-bold text-ink-900">
                  {item.kind === 'assessment' ? t(`sector.${item.sectorId}.title`) : item.fileName || item.type}
                </p>
                <p className="mt-1 text-xs text-slate-500">{formatDate(item.createdAt, language)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <Alert type="warning">{t('dashboard.disclaimer')}</Alert>
    </div>
  );
}
