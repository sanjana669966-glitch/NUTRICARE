import { useEffect, useRef, useState } from 'react';
import { Bot, Mic, MicOff, Send, Volume2, VolumeX, X, RotateCcw, Square, SkipForward, Power, Pause, Play } from 'lucide-react';
import { useAssistant } from '../hooks/useAssistant';
import { useTranslation } from '../hooks/useTranslation';
import { LANGUAGES } from '../data/languages';

export default function AssistantWidget() {
  const { t, language } = useTranslation();
  const a = useAssistant();
  const [input, setInput] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [a.messages, a.interim, a.open]);

  // Close panel visually is fine; assistant stays enabled per preference
  const langName = LANGUAGES.find((l) => l.code === language)?.nativeName || language;

  function onSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    a.handleCommand(text);
  }

  const statusLabel = a.paused || a.status === 'paused' ? t('assistant.paused') : ({
    listening: t('assistant.listening'),
    processing: t('assistant.processing'),
    speaking: t('assistant.speaking'),
    idle: t('assistant.idle'),
  }[a.status] || t('assistant.idle'));

  const statusColor = {
    listening: 'bg-red-500',
    processing: 'bg-amber-500',
    speaking: 'bg-emerald-500',
    paused: 'bg-amber-400',
    idle: 'bg-slate-400',
  }[a.status] || 'bg-slate-400';

  return (
    <>
      {/* Floating button */}
      <button
        type="button"
        onClick={() => a.setOpen((v) => !v)}
        className={`no-print fixed bottom-5 start-5 z-[70] grid h-14 w-14 place-items-center rounded-full shadow-soft transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-brand-200 ${a.enabled ? 'bg-brand-600 text-white' : 'bg-white text-brand-700 border border-brand-200'}`}
        aria-label={a.open ? t('assistant.close') : t('assistant.open')}
        aria-expanded={a.open}
        title={a.open ? t('assistant.close') : t('assistant.open')}
      >
        {a.open ? <X size={22} /> : <Bot size={24} />}
        <span className={`absolute -top-0.5 -end-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${a.enabled ? 'bg-emerald-400' : 'bg-slate-300'}`} aria-hidden="true" />
      </button>

      {/* Panel */}
      {a.open && (
        <div className="no-print fixed bottom-24 start-4 z-[70] flex w-[min(24rem,calc(100vw-2rem))] max-h-[min(34rem,calc(100vh-7rem))] flex-col overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-2xl animate-fade-up" role="dialog" aria-label={t('assistant.title')}>
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-700 to-emerald-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-white/15"><Bot size={18} /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{t('assistant.title')}</p>
                <div className="flex items-center gap-2 text-[11px] text-brand-50">
                  <span className={`inline-block h-2 w-2 rounded-full ${statusColor}`} aria-hidden="true" />
                  <span>{statusLabel}</span>
                  <span className="opacity-70">•</span>
                  <span className="truncate">{langName}</span>
                </div>
              </div>
            </div>
            <button type="button" onClick={() => a.setOpen(false)} className="rounded-lg p-1.5 hover:bg-white/15" aria-label={t('assistant.close')}>
              <X size={18} />
            </button>
          </div>

          {/* Controls */}
          <div className="border-b border-brand-100 bg-brand-50/60 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => a.toggleEnabled()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${a.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}`}
                aria-pressed={a.enabled}
                title={a.enabled ? t('assistant.disable') : t('assistant.enable')}
              >
                <Power size={13} /> {a.enabled ? t('assistant.on') : t('assistant.off')}
              </button>

              <button
                type="button"
                onClick={() => a.setMuted((v) => !v)}
                disabled={!a.enabled}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 disabled:opacity-50"
                aria-pressed={a.muted}
                title={a.muted ? t('assistant.unmute') : t('assistant.mute')}
              >
                {a.muted ? <VolumeX size={13} /> : <Volume2 size={13} />} {a.muted ? t('assistant.unmute') : t('assistant.mute')}
              </button>

              <button type="button" onClick={a.replay} disabled={!a.enabled} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 disabled:opacity-50" title={t('assistant.replay')}>
                <RotateCcw size={13} /> {t('assistant.replay')}
              </button>

              <button
                type="button"
                onClick={() => (a.paused ? a.resume() : a.pause())}
                disabled={!a.enabled || (a.status !== 'speaking' && !a.paused)}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 disabled:opacity-50"
                title={a.paused ? t('assistant.resume') : t('assistant.pause')}
              >
                {a.paused ? <Play size={13} /> : <Pause size={13} />} {a.paused ? t('assistant.resume') : t('assistant.pause')}
              </button>

              <button type="button" onClick={() => { a.stop(); a.say(t('assistant.stopped'), { speak: false }); }} disabled={!a.enabled} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 disabled:opacity-50" title={t('assistant.stop')}>
                <Square size={13} /> {t('assistant.stop')}
              </button>

              <button type="button" onClick={() => { a.stop(); a.say(t('assistant.skipped')); }} disabled={!a.enabled} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 disabled:opacity-50" title={t('assistant.skip')}>
                <SkipForward size={13} /> {t('assistant.skip')}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              {a.enabled ? t('assistant.enabled') : t('assistant.disabled')}
            </p>
          </div>

          {/* Messages */}
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-slate-50/60">
            {a.messages.length === 0 && (
              <div className="rounded-2xl bg-white p-3 text-sm text-slate-600 border border-brand-100">
                <p className="font-semibold text-brand-800 mb-1">{t('assistant.pageExplanationTitle')}</p>
                <p>{a.enabled ? t('assistant.idle') : t('assistant.disabled')}</p>
              </div>
            )}
            {a.messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm leading-relaxed ${m.role === 'user' ? 'bg-brand-600 text-white rounded-br-md' : 'bg-white text-slate-700 border border-brand-100 rounded-bl-md'}`}>
                  {m.role !== 'user' && <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-brand-700">{t('assistant.assistantLabel')}</p>}
                  {m.role === 'user' && <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-brand-100">{t('assistant.youSaid')}</p>}
                  {m.text}
                </div>
              </div>
            ))}
            {a.interim && (
              <div className="flex justify-end">
                <div className="max-w-[88%] rounded-2xl rounded-br-md bg-brand-100 px-3 py-2 text-sm text-brand-900 italic">
                  {a.interim}
                </div>
              </div>
            )}
          </div>

          {/* Error */}
          {a.error && (
            <div className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-900">{a.error}</div>
          )}

          {/* Input */}
          <form onSubmit={onSend} className="border-t border-brand-100 bg-white p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!a.enabled) { a.toggleEnabled(true); return; }
                  if (a.status === 'listening') a.stopListening();
                  else a.startListening();
                }}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${a.status === 'listening' ? 'bg-red-500 text-white animate-pulse' : 'bg-brand-600 text-white hover:bg-brand-700'} ${!a.enabled ? 'opacity-70' : ''}`}
                aria-label={a.status === 'listening' ? t('assistant.micStop') : t('assistant.micStart')}
                title={!a.enabled ? t('assistant.enable') : (a.status === 'listening' ? t('assistant.micStop') : t('assistant.micStart'))}
              >
                {a.status === 'listening' ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="input !py-2 !text-sm"
                placeholder={t('assistant.typePlaceholder')}
                aria-label={t('assistant.typePlaceholder')}
                disabled={!a.enabled}
              />
              <button type="submit" disabled={!a.enabled || !input.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white disabled:opacity-40" aria-label={t('assistant.send')}>
                <Send size={16} />
              </button>
            </div>
            {!a.canRecognize && (
              <p className="mt-2 text-[11px] text-slate-500">{t('assistant.notSupported')}</p>
            )}
          </form>
        </div>
      )}
    </>
  );
}
