'use client';

import { TICKET_PRIORITIES, TICKET_STATUSES } from '@/lib/tickets';

export const fa = (n) => new Intl.NumberFormat('fa-IR').format(n ?? 0);

export const fieldClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#90a4ff] focus:border-[#8ca3ff] disabled:bg-slate-50 disabled:text-slate-500';

export const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4361ef] focus-visible:ring-offset-1';

/** درخواست به API با قالب یکسان پاسخ؛ در صورت خطا Error با message و details پرتاب می‌کند. */
export async function api(url, { method = 'GET', body, signal } = {}) {
  const res = await fetch(url, {
    method,
    signal,
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json;
  try {
    json = await res.json();
  } catch {
    throw Object.assign(new Error('پاسخ نامعتبر از سرور'), { details: [] });
  }
  if (!json.success) throw Object.assign(new Error(json.message || 'خطا'), { details: json.errors || [] });
  return json;
}

const STATUS_STYLES = {
  open: 'bg-amber-50 text-amber-800 ring-amber-200',
  in_progress: 'bg-sky-50 text-sky-800 ring-sky-200',
  waiting_customer: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  resolved: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  closed: 'bg-slate-100 text-slate-700 ring-slate-200',
};
const STATUS_DOTS = {
  open: 'bg-amber-500',
  in_progress: 'bg-sky-500',
  waiting_customer: 'bg-indigo-500',
  resolved: 'bg-emerald-500',
  closed: 'bg-slate-400',
};

export function StatusPill({ status }) {
  const meta = TICKET_STATUSES[status];
  if (!meta) return null;
  return (
    <span
      title={meta.hint}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${STATUS_DOTS[status]}`} />
      {meta.label}
    </span>
  );
}

const PRIORITY_STYLES = {
  urgent: 'text-red-700 bg-red-50 ring-red-200',
  high: 'text-orange-700 bg-orange-50 ring-orange-200',
  normal: 'text-slate-600 bg-white ring-slate-200',
  low: 'text-slate-500 bg-white ring-slate-200',
};
export const PRIORITY_BARS = {
  urgent: 'bg-red-500',
  high: 'bg-orange-400',
  normal: 'bg-transparent',
  low: 'bg-transparent',
};

export function PriorityPill({ priority, compact = false }) {
  const meta = TICKET_PRIORITIES[priority];
  if (!meta) return null;
  if (compact && (priority === 'normal' || priority === 'low')) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${PRIORITY_STYLES[priority]}`}
    >
      {priority === 'urgent' && <span aria-hidden="true">!</span>}
      اولویت {meta.label}
    </span>
  );
}

export function SlaPill({ sla }) {
  if (sla === 'overdue') {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-medium text-white">
        عقب از مهلت پاسخ
      </span>
    );
  }
  if (sla === 'breached') {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 ring-1 ring-inset ring-red-200">
        پاسخ دیرتر از مهلت
      </span>
    );
  }
  return null;
}

export function Avatar({ name, size = 'sm' }) {
  const initials = (name || '؟')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('‌');
  const dims = size === 'sm' ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs';
  return (
    <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center rounded-full bg-[#e6ebff] font-bold text-[#3048c9] ${dims}`}>
      {initials}
    </span>
  );
}

export function requesterLabel(ticket) {
  return ticket.customer?.name || ticket.requesterName || 'بدون نام';
}
