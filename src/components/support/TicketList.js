'use client';

import { useState } from 'react';
import { TICKET_PRIORITIES, timeAgo } from '@/lib/tickets';
import { Avatar, PRIORITY_BARS, PriorityPill, SlaPill, StatusPill, fa, fieldClass, focusRing, requesterLabel } from './shared';

export const VIEWS = [
  ['active', 'فعال'],
  ['overdue', 'مهلت گذشته'],
  ['open', 'باز'],
  ['in_progress', 'در حال بررسی'],
  ['waiting_customer', 'منتظر مشتری'],
  ['resolved', 'حل‌شده'],
  ['closed', 'بسته'],
  ['all', 'همه'],
];

const KIND_PREFIX = { staff: 'پشتیبانی: ', note: 'یادداشت: ', customer: '' };

export default function TicketList({
  tickets,
  counts,
  filters,
  setFilters,
  selectedNumber,
  onSelect,
  onReset,
  loading,
  error,
  hasMore,
  onLoadMore,
  meta,
  hidden,
}) {
  const [expanded, setExpanded] = useState(false);
  const extraCount = [filters.assignee, filters.priority, filters.sort !== 'activity'].filter(Boolean).length;
  const anyFilter = filters.q || extraCount || filters.view !== 'active';
  const set = (key) => (e) => {
    const value = e.target.value;
    setFilters((f) => ({ ...f, [key]: value }));
  };

  return (
    <section
      aria-label="فهرست تیکت‌ها"
      className={`min-w-0 flex-col rounded-2xl border border-line bg-white ${hidden ? 'hidden xl:flex' : 'flex'} xl:max-h-[calc(100dvh-175px)]`}
    >
      <div className="space-y-3 border-b border-slate-100 p-4">
        <label className="relative block">
          <span className="sr-only">جستجوی تیکت</span>
          <svg aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={filters.q}
            onChange={set('q')}
            placeholder="شماره، موضوع، مشتری یا کد پروژه…"
            className={`${fieldClass} pr-9`}
          />
        </label>

        <div className="flex items-center gap-2">
          <select aria-label="وضعیت تیکت" value={filters.view} onChange={set('view')} className={`${fieldClass} !py-1.5 text-xs`}>
            {VIEWS.map(([key, label]) => (
              <option key={key} value={key}>{label}{counts?.[key] != null ? ' (' + fa(counts[key]) + ')' : ''}</option>
            ))}
          </select>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className={`shrink-0 rounded-lg border border-line px-3 py-2 text-xs text-brand-700 hover:bg-brand-50 ${focusRing}`}>
            فیلترها{extraCount > 0 && ' (' + fa(extraCount) + ')'}
          </button>
          {anyFilter && (
            <button type="button" onClick={onReset}
              className={`shrink-0 rounded-md text-xs text-slate-600 hover:underline ${focusRing}`}>پاک کردن</button>
          )}
        </div>

        <div className={expanded ? 'grid grid-cols-2 gap-2' : 'hidden'}>
          <label>
            <span className="sr-only">مسئول</span>
            <select value={filters.assignee} onChange={set('assignee')} className={`${fieldClass} !px-2 !py-1.5 text-xs`}>
              <option value="">همه‌ی مسئولان</option>
              <option value="me">تیکت‌های من</option>
              <option value="none">بدون مسئول</option>
              {(meta?.assignees || [])
                .filter((u) => u.id !== meta?.me?.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName}
                  </option>
                ))}
            </select>
          </label>
          <label>
            <span className="sr-only">اولویت</span>
            <select value={filters.priority} onChange={set('priority')} className={`${fieldClass} !px-2 !py-1.5 text-xs`}>
              <option value="">همه‌ی اولویت‌ها</option>
              {Object.entries(TICKET_PRIORITIES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2">
            <span className="sr-only">مرتب‌سازی</span>
            <select value={filters.sort} onChange={set('sort')} className={`${fieldClass} !px-2 !py-1.5 text-xs`}>
              <option value="activity">آخرین فعالیت</option>
              <option value="waiting">بیشترین انتظار</option>
              <option value="newest">جدیدترین</option>
            </select>
          </label>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" aria-busy={loading}>
        {error && (
          <p role="alert" className="m-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {!error && !loading && tickets.length === 0 && (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            <p>{counts?.all === 0 ? 'هنوز تیکتی ثبت نشده است.' : 'تیکتی با این شرایط پیدا نشد.'}</p>
          </div>
        )}
        <ul className="divide-y divide-slate-100">
          {tickets.map((t) => {
            const active = t.number === selectedNumber;
            return (
              <li key={t.id} className="relative">
                <span aria-hidden="true" className={`absolute inset-y-0 right-0 w-1 ${PRIORITY_BARS[t.priority]}`} />
                <button
                  onClick={() => onSelect(t.number)}
                  aria-current={active ? 'true' : undefined}
                  className={`block w-full px-4 py-3.5 text-right transition-colors focus:outline-none focus-visible:bg-brand-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-plum-400 ${
                    active ? 'bg-brand-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <strong className="line-clamp-1 text-sm font-semibold text-slate-800">{t.subject}</strong>
                    <time dateTime={t.lastActivityAt} className="shrink-0 text-[11px] text-slate-500">
                      {timeAgo(t.lastActivityAt)}
                    </time>
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <bdi className="text-slate-500">#{fa(t.number)}</bdi>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{requesterLabel(t)}</span>
                  </span>
                  {t.lastMessage && (
                    <span className="mt-1.5 line-clamp-1 text-xs text-slate-500">
                      {KIND_PREFIX[t.lastMessage.kind]}
                      {t.lastMessage.preview}
                    </span>
                  )}
                  <span className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StatusPill status={t.status} />
                    <PriorityPill priority={t.priority} compact />
                    <SlaPill sla={t.sla} />
                    <span className="mr-auto flex items-center gap-1 text-[11px] text-slate-500">
                      {t.assignee ? (
                        <>
                          <Avatar name={t.assignee.fullName} />
                          <span className="max-w-[7rem] truncate">{t.assignee.fullName}</span>
                        </>
                      ) : (
                        'بدون مسئول'
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {loading && <p className="px-4 py-6 text-center text-sm text-slate-500">در حال بارگذاری…</p>}
        {hasMore && !loading && (
          <div className="p-3">
            <button onClick={onLoadMore} className={`w-full rounded-lg py-2 text-sm text-brand-700 hover:bg-brand-100 ${focusRing}`}>
              نمایش تیکت‌های بیشتر
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
