'use client';

import { useId, useLayoutEffect, useRef } from 'react';

/**
 * پنجره‌ی فرم‌ها. مرورگر خودش فوکوس را داخل پنجره نگه می‌دارد و بعد از بستن به دکمه‌ی قبلی برمی‌گرداند.
 * با busy (در حال ذخیره) پنجره بسته نمی‌شود تا خطای ذخیره از دست نرود.
 */
export default function Dialog({ title, onClose, busy = false, className = 'max-w-lg', children }) {
  const ref = useRef(null);
  const titleId = useId();

  // layout effect: بستن باید پیش از حذف از صفحه انجام شود، وگرنه فوکوس برنمی‌گردد
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelector('[data-dialog-body] :is(input, select, textarea):not(:disabled)')?.focus();
    return () => dialog.close();
  }, []);

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={ref}
      dir="rtl"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        requestClose();
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        requestClose();
      }}
      // اگر مرورگر خودش پنجره را بست (مثلاً دکمه‌ی برگشت موبایل)، state هم هماهنگ شود
      onClose={() => {
        if (ref.current && !ref.current.open) onClose();
      }}
      className={`!m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto overscroll-contain rounded-2xl p-5 text-right text-slate-800 shadow-xl backdrop:bg-slate-950/50 sm:p-6 ${className}`}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">{title}</h2>
        <button
          type="button"
          onClick={requestClose}
          disabled={busy}
          aria-label="بستن"
          className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
        >
          <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div data-dialog-body>{children}</div>
    </dialog>
  );
}
