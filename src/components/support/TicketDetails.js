'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { TICKET_CATEGORIES, TICKET_CHANNELS, TICKET_PRIORITIES, TICKET_STATUSES, formatDateTime, timeAgo } from '@/lib/tickets';
import { formatJalaliDate } from '@/lib/sales-utils';
import CustomerPicker from './CustomerPicker';
import { StatusPill, fa, fieldClass, focusRing } from './shared';

const SLA_TEXT = {
  due: ['در مهلت', 'text-slate-700'],
  overdue: ['مهلت گذشته و هنوز پاسخی ثبت نشده', 'text-red-700 font-semibold'],
  met: ['به‌موقع پاسخ داده شد', 'text-emerald-700'],
  breached: ['پاسخ دیرتر از مهلت', 'text-red-700'],
  none: ['—', 'text-slate-500'],
};

function Section({ title, children }) {
  return (
    <section className="border-b border-slate-100 px-5 py-4 last:border-0">
      <h3 className="mb-3 text-xs font-semibold text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-sm">
      <span className="text-slate-600">{label}</span>
      {children}
    </label>
  );
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 py-1 text-sm">
      <dt className="text-slate-600">{label}</dt>
      <dd className="min-w-0 text-slate-800">{children}</dd>
    </div>
  );
}

export default function TicketDetails({ ticket, meta, canWrite, onPatch, saving, error, open, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open) dialog.showModal();
    else {
      dialog.close();
      setLinking(false);
    }
  }, [open]);
  const [linking, setLinking] = useState(false);
  const select = (key, options) => (
    <select
      value={ticket[key] ?? ''}
      disabled={!canWrite || saving}
      onChange={(e) => onPatch({ [key]: e.target.value })}
      className={`${fieldClass} !py-1.5`}
    >
      {options}
    </select>
  );
  const ctx = ticket.customerContext;
  const [slaText, slaClass] = SLA_TEXT[ticket.sla] || SLA_TEXT.none;

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-label="جزئیات تیکت"
      className="m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white text-slate-800 shadow-xl backdrop:bg-slate-900/40"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
        <h2 className="font-semibold">جزئیات تیکت <bdi>#{fa(ticket.number)}</bdi></h2>
        <button type="button" onClick={onClose} aria-label="بستن جزئیات" className={`rounded-lg px-2 text-xl hover:bg-slate-100 ${focusRing}`}>×</button>
      </div>
      {error && <p role="alert" className="px-5 pt-3 text-sm text-red-700">{error}</p>}
      <Section title="مدیریت تیکت">
        <div className="space-y-2.5">
          <Field label="وضعیت">
            {select(
              'status',
              Object.entries(TICKET_STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))
            )}
          </Field>
          <Field label="اولویت">
            {select(
              'priority',
              Object.entries(TICKET_PRIORITIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))
            )}
          </Field>
          <div className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-sm">
            <label htmlFor="ticket-assignee" className="text-slate-600">
              مسئول
            </label>
            <div className="flex gap-1.5">
              <select
                id="ticket-assignee"
                value={ticket.assignee?.id || ''}
                disabled={!canWrite || saving}
                onChange={(e) => onPatch({ assigneeId: e.target.value })}
                className={`${fieldClass} !py-1.5`}
              >
                <option value="">بدون مسئول</option>
                {(meta?.assignees || []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}
                  </option>
                ))}
                {ticket.assignee && !(meta?.assignees || []).some((u) => u.id === ticket.assignee.id) && (
                  <option value={ticket.assignee.id}>{ticket.assignee.fullName}</option>
                )}
              </select>
              {canWrite && meta?.me && ticket.assignee?.id !== meta.me.id && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onPatch({ assigneeId: meta.me.id })}
                  className={`shrink-0 rounded-lg px-2 text-xs text-brand-700 hover:bg-brand-100 ${focusRing}`}
                >
                  به من
                </button>
              )}
            </div>
          </div>
          <Field label="دسته‌بندی">
            {select(
              'category',
              Object.entries(TICKET_CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))
            )}
          </Field>
          <Field label="کانال">
            {select(
              'channel',
              Object.entries(TICKET_CHANNELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))
            )}
          </Field>
        </div>
      </Section>

      <Section title="مشتری">
        {ticket.customer ? (
          <div className="space-y-3">
            <div>
              {ctx?.canViewSales ? (
                <Link href={`/admin/sales/${ticket.customer.id}`} className={`font-semibold text-brand-700 hover:underline ${focusRing} rounded`}>
                  {ticket.customer.name}
                </Link>
              ) : (
                <strong className="font-semibold">{ticket.customer.name}</strong>
              )}
              {ticket.customer.isArchived && <span className="mr-2 text-xs text-slate-500">(بایگانی)</span>}
            </div>
            <dl>
              {ticket.customer.projectCode != null && (
                <Row label="کد پروژه">
                  <bdi>{fa(ticket.customer.projectCode)}</bdi>
                </Row>
              )}
              {ctx?.canViewSales && (
                <>
                  <Row label="پلن فعال">{ctx.activeSubscription?.planName || 'اشتراک فعالی ندارد'}</Row>
                  {ctx.activeSubscription?.endDate && <Row label="پایان اشتراک">{formatJalaliDate(ctx.activeSubscription.endDate)}</Row>}
                </>
              )}
              {ticket.requesterContact && (
                <Row label="راه ارتباطی">
                  <bdi>{ticket.requesterContact}</bdi>
                </Row>
              )}
            </dl>
            {ctx?.otherTickets?.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-slate-500">تیکت‌های دیگر این مشتری</p>
                <ul className="space-y-1">
                  {ctx.otherTickets.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/admin/support?ticket=${t.number}`}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50 ${focusRing}`}
                      >
                        <span className="min-w-0 truncate">
                          <bdi className="text-slate-500">#{fa(t.number)}</bdi> {t.subject}
                        </span>
                        <StatusPill status={t.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <dl>
              <Row label="درخواست‌دهنده">{ticket.requesterName || '—'}</Row>
              {ticket.requesterContact && (
                <Row label="راه ارتباطی">
                  <bdi>{ticket.requesterContact}</bdi>
                </Row>
              )}
            </dl>
            <p className="text-xs text-slate-500">این تیکت به مشتری‌ای در CRM وصل نیست.</p>
            {canWrite &&
              (linking ? (
                <CustomerPicker
                  label="اتصال به مشتری CRM"
                  value={null}
                  autoFocus
                  onChange={(c) => {
                    if (c) onPatch({ customerId: c.id });
                    setLinking(false);
                  }}
                />
              ) : (
                <button
                  onClick={() => setLinking(true)}
                  className={`rounded-lg border border-dashed border-brand-300 px-3 py-1.5 text-xs text-brand-700 hover:bg-brand-100 ${focusRing}`}
                >
                  + اتصال به مشتری CRM
                </button>
              ))}
          </div>
        )}
      </Section>

      <Section title="زمان‌ها و مهلت پاسخ">
        <dl>
          <Row label="ایجاد">
            <span title={formatDateTime(ticket.createdAt)}>{timeAgo(ticket.createdAt)}</span>
            {ticket.createdBy && <span className="text-slate-500"> · {ticket.createdBy.fullName}</span>}
          </Row>
          <Row label="مهلت پاسخ">{formatDateTime(ticket.responseDueAt)}</Row>
          <Row label="وضعیت مهلت">
            <span className={slaClass}>{slaText}</span>
          </Row>
          <Row label="اولین پاسخ">{ticket.firstResponseAt ? formatDateTime(ticket.firstResponseAt) : '—'}</Row>
          {ticket.resolvedAt && <Row label="حل/بسته شدن">{formatDateTime(ticket.resolvedAt)}</Row>}
          <Row label="آخرین فعالیت">{timeAgo(ticket.lastActivityAt)}</Row>
        </dl>
      </Section>
    </dialog>
  );
}
