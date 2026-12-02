import { X } from 'lucide-react';
import { useOrderContext } from '../context/OrderContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useOrderContext();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-4 z-[60] flex max-w-sm flex-col gap-2 sm:bottom-6 sm:left-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-md ${
            toast.tone === 'success'
              ? 'border-[#0B2E78] bg-[#0B2E78] text-[#FAF7F0]'
              : toast.tone === 'warning'
              ? 'border-[#C8232C] bg-[#FAF7F0] text-[#C8232C]'
              : 'border-[#0B2E78]/25 bg-[#FAF7F0] text-[#3A2618]'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Tutup notifikasi"
            className="rounded p-1 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
