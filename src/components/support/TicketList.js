'use client';

import { TICKET_PRIORITIES } from '@/lib/tickets';
import { timeAgo } from '@/lib/tickets';
import { Avatar, PRIORITY_BARS, PriorityPill, SlaPill, StatusPill, fa, fieldClass, focusRing, requesterLabel } from './shared';

export const VIEWS = [
  ['active', 'فعال'],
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
  loading,
  error,
  hasMore,
  onLoadMore,
  meta,
  hidden,
}) {
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const anyFilter = filters.q || filters.assignee || filters.priority || filters.category || filters.view !== 'active';

  return (
    <section
      aria-label="فهرست تیکت‌ها"
      className={`min-w-0 flex-col rounded-2xl border border-[#e3e8f2] bg-white ${hidden ? 'hidden xl:flex' : 'flex'} xl:max-h-[calc(100dvh-235px)]`}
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

        <div role="group" aria-label="فیلتر وضعیت تیکت" className="flex flex-wrap gap-1">
          {VIEWS.map(([key, label]) => {
            const selected = filters.view === key;
            return (
              <button
                key={key}
                aria-pressed={selected}
                onClick={() => setFilters((f) => ({ ...f, view: key }))}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${focusRing} ${
                  selected ? 'bg-[#4361ef] font-semibold text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
                {counts && counts[key] != null && (
                  <span className={`rounded-full px-1.5 text-[10px] ${selected ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}`}>
                    {fa(counts[key])}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2">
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
          <label>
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
            {anyFilter && (
              <button
                onClick={() => setFilters((f) => ({ ...f, q: '', assignee: '', priority: '', category: '', view: 'active' }))}
                className={`mt-3 rounded-md px-2 py-1 text-[#3048c9] hover:underline ${focusRing}`}
              >
                پاک کردن فیلترها
              </button>
            )}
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
                  className={`block w-full px-4 py-3.5 text-right transition-colors focus:outline-none focus-visible:bg-[#eef1ff] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4361ef] ${
                    active ? 'bg-[#eef1ff]' : 'hover:bg-slate-50'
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
            <button onClick={onLoadMore} className={`w-full rounded-lg py-2 text-sm text-[#3048c9] hover:bg-[#eef1ff] ${focusRing}`}>
              نمایش تیکت‌های بیشتر
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
