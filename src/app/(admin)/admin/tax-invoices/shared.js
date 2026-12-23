'use client';

import { useEffect, useRef, useState } from 'react';

export const fa = (n) => Number(n).toLocaleString('fa-IR');
export const field = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-400';

export async function api(url, { method = 'GET', json, body } = {}) {
  let result;
  try {
    const response = await fetch(url, {
      method, body: json ? JSON.stringify(json) : body, cache: 'no-store',
      headers: json ? { 'Content-Type': 'application/json' } : undefined,
    });
    result = await response.json();
  } catch {
    throw new Error('ارتباط با سرور برقرار نشد. دوباره امتحان کنید.');
  }
  if (!result.success) throw new Error([result.message, ...(result.errors || [])].join(' '));
  return result.data;
}

/** اجرای یک عملیات با نمایش خطا و قفل دکمه */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error: error && <p role="alert" className="text-sm leading-6 text-red-700">{error}</p> };
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      dir="rtl"
      aria-labelledby="tax-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%_-_1.5rem)] max-w-xl rounded-2xl p-5 text-right text-sm text-slate-800 shadow-xl backdrop:bg-slate-950/40 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="tax-dialog-title" className="text-base font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="بستن" className="rounded-lg px-2 text-xl hover:bg-slate-100">×</button>
      </div>
      {children}
    </dialog>
  );
}
