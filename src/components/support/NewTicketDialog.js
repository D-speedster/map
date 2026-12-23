'use client';

import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { LIMITS, TICKET_CATEGORIES, TICKET_CHANNELS, TICKET_PRIORITIES } from '@/lib/tickets';
import CustomerPicker from './CustomerPicker';
import { api, fa, fieldClass, focusRing } from './shared';

const EMPTY = {
  subject: '',
  message: '',
  category: 'technical',
  priority: 'normal',
  channel: 'phone',
  requesterName: '',
  requesterContact: '',
};

export default function NewTicketDialog({ open, onClose, onCreated, meta, initialCustomer = null }) {
  const dialogRef = useRef(null);
  const [form, setForm] = useState(EMPTY);
  const [customer, setCustomer] = useState(initialCustomer);
  const [noCustomer, setNoCustomer] = useState(false);
  const [assigneeId, setAssigneeId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setForm(EMPTY);
      setCustomer(initialCustomer);
      setNoCustomer(false);
      setAssigneeId(meta?.me?.id || '');
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialCustomer, meta]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const json = await api('/api/support/tickets', {
        method: 'POST',
        body: {
          ...form,
          customerId: noCustomer ? null : customer?.id || null,
          requesterName: noCustomer ? form.requesterName : '',
          assigneeId,
        },
      });
      onCreated(json.data.ticket, json.message);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-ticket-title"
      onClose={onClose}
      onCancel={onClose}
      className="m-auto w-[calc(100%_-_1.5rem)] max-w-2xl rounded-2xl p-0 text-slate-800 shadow-2xl backdrop:bg-slate-950/50"
    >
      <form onSubmit={submit} className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="new-ticket-title" className="text-base font-semibold">
            تیکت جدید
          </h2>
          <button type="button" onClick={onClose} aria-label="بستن" className={`rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 ${focusRing}`}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-6 py-5 text-sm">
          <fieldset className="space-y-3">
            <legend className="sr-only">درخواست‌دهنده</legend>
            {!noCustomer ? (
              <CustomerPicker value={customer} onChange={setCustomer} label="مشتری CRM" autoFocus={!customer} />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-ticket-requester" className="mb-1.5 block font-medium text-slate-700">
                    نام درخواست‌دهنده <span className="text-red-600" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="new-ticket-requester"
                    required
                    autoFocus
                    maxLength={LIMITS.requesterName}
                    value={form.requesterName}
                    onChange={set('requesterName')}
                    className={fieldClass}
                  />
                </div>
                <label className="block">
                  <span className="mb-1.5 block font-medium text-slate-700">راه ارتباطی (اختیاری)</span>
                  <input
                    maxLength={LIMITS.requesterContact}
                    value={form.requesterContact}
                    onChange={set('requesterContact')}
                    placeholder="تلفن یا ایمیل"
                    dir="auto"
                    className={fieldClass}
                  />
                </label>
              </div>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600">
              <input
                type="checkbox"
                checked={noCustomer}
                onChange={(e) => setNoCustomer(e.target.checked)}
                className="h-4 w-4 accent-brand-600"
              />
              درخواست‌دهنده در CRM ثبت نشده است
            </label>
          </fieldset>

          <div>
            <label htmlFor="new-ticket-subject" className="mb-1.5 block font-medium text-slate-700">
              موضوع <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <input
              id="new-ticket-subject"
              required
              maxLength={LIMITS.subject}
              value={form.subject}
              onChange={set('subject')}
              placeholder="خلاصه‌ی درخواست در یک جمله"
              className={fieldClass}
            />
          </div>

          <div>
            <label htmlFor="new-ticket-message" className="mb-1.5 block font-medium text-slate-700">
              شرح درخواست <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <textarea
              id="new-ticket-message"
              aria-describedby="new-ticket-message-count"
              required
              rows={4}
              maxLength={LIMITS.body}
              value={form.message}
              onChange={set('message')}
              dir="auto"
              className={`${fieldClass} leading-7`}
            />
            <span id="new-ticket-message-count" className="mt-1 block text-left text-xs text-slate-500" dir="ltr">
              {fa(form.message.length)} / {fa(LIMITS.body)}
            </span>
          </div>

          <details className="rounded-xl border border-line p-3" key={String(open)}>
            <summary className="cursor-pointer text-xs leading-6 text-brand-700">
              تنظیمات تیکت · {TICKET_CATEGORIES[form.category]} · {TICKET_PRIORITIES[form.priority].label} · {TICKET_CHANNELS[form.channel]} · {meta?.assignees?.find(u => u.id === assigneeId)?.fullName || 'بدون مسئول'}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block font-medium text-slate-700">دسته‌بندی</span>
                <select value={form.category} onChange={set('category')} className={fieldClass}>
                  {Object.entries(TICKET_CATEGORIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block font-medium text-slate-700">اولویت</span>
                <select value={form.priority} onChange={set('priority')} className={fieldClass}>
                  {Object.entries(TICKET_PRIORITIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label} (پاسخ تا {fa(v.responseHours)} ساعت)
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block font-medium text-slate-700">کانال دریافت</span>
                <select value={form.channel} onChange={set('channel')} className={fieldClass}>
                  {Object.entries(TICKET_CHANNELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block font-medium text-slate-700">مسئول</span>
                <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={fieldClass}>
                  <option value="">بدون مسئول</option>
                  {(meta?.assignees || []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                      {u.id === meta?.me?.id ? ' (من)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              <p className="font-medium">{error.message}</p>
              {error.details?.length > 1 && (
                <ul className="mt-1 list-disc pr-5">
                  {error.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3">
          <Button variant="secondary" onClick={onClose}>
            انصراف
          </Button>
          <Button type="submit" loading={saving}>
            ثبت تیکت
          </Button>
        </div>
      </form>
    </dialog>
  );
}
