'use client';

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'إلغاء',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      style={{ background: 'var(--overlay)' }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 text-center shadow-2xl"
        style={{ background: 'var(--card)', border: '1px solid var(--line)' }}
      >
        <h3 className="m-0 text-xl font-extrabold" style={{ color: 'var(--ink)' }}>
          {title}
        </h3>
        <p className="mt-2 mb-0 text-[15px]" style={{ color: 'var(--mut)' }}>
          {message}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`${danger ? 'btn-danger' : 'btn-pri'} min-h-11 px-6 text-sm`}
          >
            {loading ? 'جاري التنفيذ...' : confirmLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="btn-ghost min-h-11 px-6 text-sm"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
