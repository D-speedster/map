'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { canAccess } from '@/lib/access';
import { timeAgo } from '@/lib/tickets';
import { PriorityPill, SlaPill, StatusPill, api, fa, focusRing } from '@/components/support/shared';

/** تیکت‌های پشتیبانی یک مشتری در پرونده‌ی مشتری. */
export default function CustomerTicketsSection({ customerId }) {
  const { data: session } = useSession();
  const canRead = canAccess(session?.user, 'support', 'read');
  const canWrite = canAccess(session?.user, 'support', 'write');
  const [tickets, setTickets] = useState(null);
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canRead) return;
    api(`/api/support/tickets?view=all&customerId=${encodeURIComponent(customerId)}&pageSize=10`)
      .then((json) => {
        setTickets(json.data.tickets);
        setCounts(json.data.counts);
      })
      .catch((err) => setError(err.message));
  }, [customerId, canRead]);

  if (!canRead) return null;

  return (
    <section aria-labelledby="customer-tickets-title" className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="customer-tickets-title" className="text-base font-semibold text-slate-900">
            تیکت‌های پشتیبانی
          </h2>
          {counts && (
            <p className="mt-0.5 text-xs text-slate-600">
              {fa(counts.active)} فعال از {fa(counts.all)} تیکت
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {counts?.all > 10 && (
            <Link href="/admin/support" className={`rounded-lg px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100 ${focusRing}`}>
              همه‌ی تیکت‌ها
            </Link>
          )}
          {canWrite && (
            <Link
              href={`/admin/support?newFor=${encodeURIComponent(customerId)}`}
              className={`rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 ${focusRing}`}
            >
              + ثبت تیکت
            </Link>
          )}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!error && tickets === null && <p className="text-sm text-slate-500">در حال بارگذاری…</p>}
      {tickets?.length === 0 && <p className="py-4 text-center text-sm text-slate-500">این مشتری هنوز تیکتی ندارد.</p>}
      {tickets?.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link
                href={`/admin/support?ticket=${t.number}`}
                className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm hover:bg-slate-50 ${focusRing}`}
              >
                <bdi className="text-xs text-slate-500">#{fa(t.number)}</bdi>
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{t.subject}</span>
                <StatusPill status={t.status} />
                <PriorityPill priority={t.priority} compact />
                <SlaPill sla={t.sla} />
                <time dateTime={t.lastActivityAt} className="text-xs text-slate-500">
                  {timeAgo(t.lastActivityAt)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
