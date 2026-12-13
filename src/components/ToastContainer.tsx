import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '@/src/types/storage';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';

        const containerClasses = isSuccess
          ? 'border-emerald-200 bg-white text-slate-900'
          : isError
            ? 'border-red-200 bg-white text-slate-900'
            : 'border-slate-200 bg-white text-slate-900';

        const iconClasses = isSuccess
          ? 'text-[#0D7A5F]'
          : isError
            ? 'text-red-600'
            : 'text-[#0D7A5F]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg shadow-slate-900/5 transition-all duration-200 ${containerClasses}`}
          >
            <div className={`mt-0.5 shrink-0 ${iconClasses}`}>
              {isSuccess ? (
                <CheckCircle2 className="h-4.5 w-4.5" />
              ) : isError ? (
                <AlertCircle className="h-4.5 w-4.5" />
              ) : (
                <Info className="h-4.5 w-4.5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-[#0D7A5F]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
