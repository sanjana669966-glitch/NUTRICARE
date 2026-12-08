import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronDown, ChevronUp, FileText, History, ScanLine, Trash2 } from 'lucide-react';
import { Alert, EmptyState, SectionHeading } from '../components/UI';
import { useTranslation } from '../hooks/useTranslation';
import { useApp } from '../hooks/useApp';
import { useAssistant } from '../hooks/useAssistant';
import { formatDate } from '../utils/helpers';
import { deleteScanFile } from '../services/storageService';

export default function HistoryPage() {
  const { t, language } = useTranslation();
  const { assessments, uploads, removeAssessment, removeUpload, demoMode } = useApp();
  const navigate = useNavigate();
  const assistant = useAssistant();
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    if (!assistant?.enabled) return undefined;
    return assistant.registerHandler('/history', {
      suppressAutoExplain: false,
      onUserText: async (text, intent) => {
        const n = String(text || '').toLowerCase();
        if (/(scanner|scan)/.test(n)) { assistant.say(t('nav.scanner')); navigate('/scanner'); return true; }
        if (intent?.type === 'repeat') { assistant.say([t('assistant.explainHistory'), t('assistant.howHistory')].join(' ')); return true; }
        return false;
      },
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistant?.enabled, assistant?.registerHandler, t]);

  async function onDeleteAssessment(id) {
    if (window.confirm(t('history.confirmDelete'))) await removeAssessment(id);
  }

  async function onDeleteUpload(item) {
    if (!window.confirm(t('history.confirmDelete'))) return;
    await deleteScanFile(item);
    await removeUpload(item);
  }

  return (
    <div className="space-y-8">
      <SectionHeading title={t('history.title')} subtitle={t('history.subtitle')} />
      {demoMode && <Alert type="info">{t('history.demoNote')}</Alert>}

      <section className="card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-brand-700"><FileText size={20} /><h2 className="text-lg font-extrabold text-ink-900">{t('history.sectionAssessments')}</h2></div>
        {assessments.length === 0 ? (
          <EmptyState icon={History} title={t('history.emptyTitle')} action={<Link to="/sectors" className="btn-primary">{t('history.startNew')}</Link>}>
            {t('history.emptyText')}
          </EmptyState>
        ) : (
          <div className="space-y-3">
            {assessments.map((item) => {
              const open = openId === item.id;
              return (
                <article key={item.id} className="rounded-2xl border border-brand-100 bg-white">
                  <button type="button" onClick={() => setOpenId(open ? null : item.id)} className="flex w-full items-center justify-between gap-3 p-4 text-start">
                    <div>
                      <p className="font-bold text-ink-900">{t(`sector.${item.sectorId}.title`)}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays size={13} /> {formatDate(item.createdAt, language)}</p>
                    </div>
                    <span className="flex items-center gap-2 text-brand-700">{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
                  </button>
                  {open && (
                    <div className="border-t border-brand-100 p-4 text-sm">
                      <p className="font-bold text-ink-900">{t('history.answersTitle')}</p>
                      <div className="mt-2 grid gap-1.5">
                        {Object.entries(item.answers || {}).map(([key, value]) => (
                          <div key={key} className="flex flex-wrap justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                            <span className="min-w-0 break-words text-slate-600">{t(`sector.${item.sectorId}.questions.${key}`)}</span>
                            <span className="break-words font-semibold text-brand-700">{t(`assessment.${value}`)}</span>
                          </div>
                        ))}
                      </div>
                      {item.additionalSymptoms && <p className="mt-3 break-words"><span className="font-bold">{t('report.additionalSection')}:</span> {item.additionalSymptoms}</p>}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => onDeleteAssessment(item.id)} className="btn-secondary text-red-700 border-red-200 hover:bg-red-50"><Trash2 size={15} /> {t('history.delete')}</button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-brand-700"><ScanLine size={20} /><h2 className="text-lg font-extrabold text-ink-900">{t('history.sectionUploads')}</h2></div>
        {uploads.length === 0 ? (
          <p className="text-sm text-slate-500">{t('history.noUploads')}</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {uploads.map((item) => (
              <article key={item.id} className="rounded-2xl border border-brand-100 p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-brand-600">{t(`scanner.${item.type}Title`)}</p>
                    <p className="mt-1 font-bold text-ink-900 break-all">{item.fileName}</p>
                    <p className="text-xs text-slate-500">{formatDate(item.createdAt, language)}</p>
                  </div>
                  <button type="button" onClick={() => onDeleteUpload(item)} className="shrink-0 rounded-full p-3 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={t('common.delete')}><Trash2 size={16} /></button>
                </div>
                {item.extractedText && <p className="mt-2 line-clamp-3 text-xs text-slate-600">{item.extractedText}</p>}
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to="/dashboard" className="btn-secondary">{t('history.backDashboard')}</Link>
        <Link to="/sectors" className="btn-primary">{t('history.startNew')}</Link>
      </div>
    </div>
  );
}
