import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { ToastItem, dismissToast } from './toastSlice';

function ToastRow({ toast }: { toast: ToastItem }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(dismissToast(toast.id));
    }, 3600);
    return () => clearTimeout(timer);
  }, [dispatch, toast.id]);

  const icon =
    toast.variant === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
    ) : toast.variant === 'info' ? (
      <Info className="h-4 w-4 shrink-0 text-[#38BDF8]" />
    ) : (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
    );

  const ringClass =
    toast.variant === 'error'
      ? 'border-[#EF4444]/40'
      : toast.variant === 'info'
        ? 'border-[#38BDF8]/30'
        : 'border-[#22C55E]/40';

  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-2.5 rounded-2xl border bg-[#0D1710] px-4 py-3 text-white shadow-2xl ${ringClass}`}
    >
      <div className="mt-0.5">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white">{toast.title}</p>
        {toast.message && (
          <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-300">{toast.message}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => dispatch(dismissToast(toast.id))}
        aria-label="Dismiss notification"
        className="rounded-lg p-0.5 text-gray-400 transition hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const items = useAppSelector((state) => state.toast.items);

  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex flex-col gap-2">
      {items.map((item) => (
        <ToastRow key={item.id} toast={item} />
      ))}
    </div>
  );
}
