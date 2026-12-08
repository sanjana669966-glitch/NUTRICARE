import { Link } from 'react-router-dom';
import { Apple, ArrowRight, BookOpen, Bot, Languages, Mic, Power, ScanLine, ShieldCheck, Sparkles } from 'lucide-react';
import RegistrationForm from '../components/RegistrationForm';
import LanguageSelector from '../components/LanguageSelector';
import SmartImage from '../components/SmartImage';
import { useTranslation } from '../hooks/useTranslation';
import { useAssistant } from '../hooks/useAssistant';
import { IMAGES } from '../data/images';

export default function HomePage() {
  const { t } = useTranslation();
  const assistant = useAssistant();

  const features = [
    { icon: BookOpen, title: t('home.feature1Title'), text: t('home.feature1Text'), color: 'bg-emerald-50 text-emerald-700' },
    { icon: ScanLine, title: t('home.feature2Title'), text: t('home.feature2Text'), color: 'bg-sky-50 text-sky-700' },
    { icon: Apple, title: t('home.feature3Title'), text: t('home.feature3Text'), color: 'bg-amber-50 text-amber-700' },
  ];

  const steps = [
    { number: '01', title: t('home.step1'), text: t('home.step1Text') },
    { number: '02', title: t('home.step2'), text: t('home.step2Text') },
    { number: '03', title: t('home.step3'), text: t('home.step3Text') },
  ];

  return (
    <div className="space-y-16 pb-8">
      <section className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="reveal min-w-0">
          <span className="pill bg-brand-100 text-brand-800"><Sparkles size={14} aria-hidden="true" /> {t('home.badge')}</span>
          <h1 className="mt-5 break-words text-4xl font-extrabold leading-[1.12] tracking-tight text-ink-900 sm:text-5xl lg:text-[3.4rem]">
            {t('home.titleLead')}<br />
            <span className="bg-gradient-to-r from-brand-600 to-emerald-500 bg-clip-text text-transparent">{t('home.titleAccent')}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">{t('home.subtitle')}</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="#register" className="btn-primary">
              {t('home.continueBtn')} <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <div className="flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-2 text-xs font-bold text-brand-800">
              <Languages size={15} aria-hidden="true" /> <span className="me-1">{t('nav.language')}:</span>
              <LanguageSelector variant="hero" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-brand-200 bg-white/90 p-3 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${assistant.enabled ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                <Bot size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink-900">{t('assistant.title')}</p>
                <p className="text-xs text-slate-500">{assistant.enabled ? t('assistant.enabled') : t('assistant.disabled')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => assistant.toggleEnabled()}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${assistant.enabled ? 'bg-emerald-600 text-white' : 'bg-brand-600 text-white'}`}
              aria-pressed={assistant.enabled}
            >
              <Power size={15} aria-hidden="true" />
              {assistant.enabled ? t('assistant.disable') : t('assistant.enable')}
            </button>
            {assistant.enabled && (
              <button
                type="button"
                onClick={() => { assistant.setOpen(true); assistant.startListening(); }}
                className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-bold text-brand-800"
              >
                <Mic size={15} aria-hidden="true" /> {t('assistant.micStart')}
              </button>
            )}
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {[ShieldCheck, Languages, Sparkles].map((Icon, index) => {
              const labels = [t('home.trust3'), t('home.trust2'), t('home.trust1')];
              return (
                <div key={index} className="flex items-center gap-2 rounded-2xl bg-white/80 px-3 py-2.5 text-xs font-bold text-ink-700 shadow-sm">
                  <Icon size={16} className="text-brand-600" aria-hidden="true" /> {labels[index]}
                </div>
              );
            })}
          </div>

          <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-4">
            <SmartImage src={IMAGES.fruits} fallback={IMAGES.heroFallback} alt={t('home.heroAlt')} className="h-20 rounded-2xl sm:h-28" priority sizes="(max-width: 640px) 33vw, 240px" />
            <SmartImage src={IMAGES.nutrition} fallback={IMAGES.heroFallback} alt={t('home.heroAlt')} className="h-20 rounded-2xl sm:h-28" />
            <SmartImage src={IMAGES.yoga} fallback={IMAGES.heroFallback} alt={t('home.heroAlt')} className="h-20 rounded-2xl sm:h-28" />
          </div>
        </div>

        <div className="reveal" style={{ animationDelay: '120ms' }}>
          <RegistrationForm />
        </div>
      </section>

      <section>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker mb-2">NUTRICARE</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">{t('home.featuresTitle')}</h2>
          </div>
          <p className="max-w-md text-sm text-slate-600">{t('home.footerNote')}</p>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="card card-hover p-6">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ${feature.color}`}>
                <feature.icon size={23} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-ink-900">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 to-emerald-600 p-6 text-white shadow-soft sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-brand-100">{t('home.howTitle')}</p>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t('home.howTitle')}</h2>
            <p className="mt-2 text-sm text-brand-50">{t('home.howSubtitle')}</p>
            <div className="mt-6 grid gap-4">
              {steps.map((step) => (
                <div key={step.number} className="flex gap-4 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <span className="text-xl font-extrabold text-brand-100">{step.number}</span>
                  <div>
                    <h3 className="font-bold">{step.title}</h3>
                    <p className="mt-1 text-sm text-brand-50">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <SmartImage
            src={IMAGES.hero}
            fallback={IMAGES.heroFallback}
            alt={t('home.heroAlt')}
            className="h-56 w-full rounded-3xl shadow-xl sm:h-72 lg:h-96"
            imgClassName="transition duration-700 hover:scale-105"
            priority
            sizes="(max-width: 1024px) 100vw, 45vw"
          />
        </div>
      </section>
    </div>
  );
}
