import { X } from 'lucide-react';
import type { ToastItem } from '../types/arapena';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (!toasts.length) return null;
  return (
    <div className="fixed top-3 left-3 right-3 sm:top-4 sm:left-auto sm:right-4 z-[80] flex flex-col gap-2 sm:w-full sm:max-w-sm no-print">
      {toasts.map((t) => {
        const cls =
          t.type === 'success'
            ? 'bg-emerald-700 text-white border-emerald-600'
            : t.type === 'error'
              ? 'bg-rose-700 text-white border-rose-600'
              : t.type === 'warning'
                ? 'bg-amber-600 text-white border-amber-500'
                : 'bg-slate-900 text-white border-slate-700';
        return (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-lg border shadow-md text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in ${cls}`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="opacity-80 hover:opacity-100 shrink-0 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
