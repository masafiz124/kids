import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Info,
  MessageSquare,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { ToastItem, UiModalState, WaQueueItem } from '../types';
import { buildWaDirectHref } from '../lib/whatsapp';

interface GlobalUIProps {
  toasts: ToastItem[];
  onDismissToast: (id: string) => void;
  modal: UiModalState;
  onCloseModal: () => void;
  waQueue: WaQueueItem[];
  onRemoveWaItem: (id: string) => void;
  onClearWaQueue: () => void;
  onCopyWaMessage: (text: string) => void;
  isOnline: boolean;
}

export const GlobalUI: React.FC<GlobalUIProps> = ({
  toasts,
  onDismissToast,
  modal,
  onCloseModal,
  waQueue,
  onRemoveWaItem,
  onClearWaQueue,
  onCopyWaMessage,
  isOnline,
}) => {
  const [waExpanded, setWaExpanded] = useState(false);

  const toneIcon = {
    info: <Info className="h-5 w-5 text-sky-400" />,
    success: <CheckCircle2 className="h-5 w-5 text-emerald-400" />,
    warning: <AlertTriangle className="h-5 w-5 text-amber-400" />,
    danger: <XCircle className="h-5 w-5 text-rose-400" />,
  }[modal.tone];

  return (
    <>
      {/* Offline banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-40 rounded-lg border border-amber-500/40 bg-slate-900 px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg">
          Mode Offline — Periksa koneksi internet untuk sinkronisasi cloud.
        </div>
      )}

      {/* Floating Toast Container */}
      <div
        id="ikids-toast-container"
        aria-live="polite"
        className="no-print pointer-events-none fixed top-4 right-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => {
          const accent =
            t.type === 'success'
              ? 'border-emerald-500/40 text-emerald-200'
              : t.type === 'error'
              ? 'border-rose-500/40 text-rose-200'
              : t.type === 'warning'
              ? 'border-amber-500/40 text-amber-200'
              : 'border-slate-700 text-slate-200';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-lg border bg-slate-900/95 px-3.5 py-2.5 text-sm shadow-xl backdrop-blur-sm transition-all ${accent}`}
            >
              <span className="leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => onDismissToast(t.id)}
                aria-label="Tutup notifikasi"
                className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Global Dialog Modal */}
      <div
        id="ikids-ui-modal"
        role="dialog"
        aria-modal="true"
        aria-hidden={!modal.open}
        className={`no-print fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs transition-opacity ${
          modal.open ? 'pointer-events-auto opacity-100' : 'pointer-events-none hidden opacity-0'
        }`}
        onClick={(e) => {
          if (e.target === e.currentTarget) onCloseModal();
        }}
      >
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">{toneIcon}</div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-slate-100">{modal.title}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {modal.message}
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            {modal.buttons.map((btn, idx) => {
              const cls =
                btn.variant === 'danger'
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : btn.variant === 'primary'
                  ? 'bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400'
                  : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800';
              return (
                <button
                  key={`${btn.label}-${idx}`}
                  type="button"
                  onClick={() => void btn.onClick()}
                  className={`rounded-lg px-4 py-2 text-sm transition-colors whitespace-nowrap ${cls}`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating WhatsApp Queue Widget */}
      <div id="wa-queue-root" className="no-print fixed right-4 bottom-4 z-50 max-w-[calc(100vw-2rem)]">
        {waQueue.length > 0 && (
          <div className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setWaExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-3 bg-slate-900 px-4 py-3 text-left transition-colors hover:bg-slate-800/70"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MessageSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="truncate text-sm font-semibold text-slate-100">
                  Antrean WhatsApp
                </span>
                <span className="font-mono-num text-xs font-semibold text-emerald-400">
                  ({waQueue.length})
                </span>
              </div>
              {waExpanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
              ) : (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
              )}
            </button>

            {waExpanded && (
              <div className="border-t border-slate-800">
                <div className="max-h-72 divide-y divide-slate-800/80 overflow-y-auto">
                  {waQueue.map((item) => (
                    <div key={item.id} className="p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-100">{item.nama}</p>
                          <p className="font-mono-num text-xs text-slate-400">
                            {item.kode} · {item.status}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-400">{item.tipeHp}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveWaItem(item.id)}
                          aria-label="Hapus dari antrean"
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <a
                          href={buildWaDirectHref(item.wa, item.message)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onRemoveWaItem(item.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Kirim WA
                        </a>
                        <button
                          type="button"
                          onClick={() => onCopyWaMessage(item.message)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:bg-slate-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Salin
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 px-3.5 py-2">
                  <span className="text-xs text-slate-500">Klik Kirim untuk membuka WA</span>
                  <button
                    type="button"
                    onClick={onClearWaQueue}
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    Bersihkan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
