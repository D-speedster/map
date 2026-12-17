'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { LIMITS, TICKET_CATEGORIES, TICKET_CHANNELS, TICKET_STATUSES, formatDateTime } from '@/lib/tickets';
import { Avatar, PriorityPill, SlaPill, StatusPill, api, fa, focusRing, requesterLabel } from './shared';

const MODES = {
  staff: {
    label: 'پاسخ به مشتری',
    placeholder: 'پاسخی که برای مشتری فرستاده‌اید یا می‌فرستید…',
    submit: 'ثبت پاسخ',
    auto: 'منتظر مشتری',
  },
  customer: {
    label: 'ثبت پیام مشتری',
    placeholder: 'پیامی که مشتری از تلفن، ایمیل یا پیام‌رسان فرستاده است…',
    submit: 'ثبت پیام مشتری',
    auto: 'باز',
  },
  note: {
    label: 'یادداشت داخلی',
    placeholder: 'یادداشت برای همکاران؛ برای مشتری فرستاده نمی‌شود…',
    submit: 'ثبت یادداشت',
    auto: 'بدون تغییر',
  },
};

const dayFormatter = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeFormatter = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit' });
const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date(d));

function Message({ message, ticket }) {
  const time = (
    <time dateTime={message.createdAt} title={formatDateTime(message.createdAt)}>
      {timeFormatter.format(new Date(message.createdAt))}
    </time>
  );

  if (message.kind === 'event') {
    return (
      <li className="flex justify-center">
        <p className="max-w-[90%] whitespace-pre-line rounded-full bg-slate-100 px-3 py-1 text-center text-[11px] leading-5 text-slate-600">
          {message.author?.fullName && <span className="font-medium">{message.author.fullName}: </span>}
          {message.body} · {time}
        </p>
      </li>
    );
  }

  if (message.kind === 'note') {
    return (
      <li className="mx-auto w-full max-w-[92%]">
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="mb-1 flex items-center gap-2 text-[11px] text-amber-800">
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            <strong>یادداشت داخلی</strong>
            <span>— {message.author?.fullName || 'کاربر حذف‌شده'}</span>
            <span className="mr-auto">{time}</span>
          </p>
          <p dir="auto" className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-800">
            {message.body}
          </p>
        </div>
      </li>
    );
  }

  const staff = message.kind === 'staff';
  const who = staff ? message.author?.fullName || 'پشتیبانی' : requesterLabel(ticket);
  return (
    <li className={`flex flex-col gap-1 ${staff ? 'items-end' : 'items-start'}`}>
      <p className="flex items-center gap-2 text-[11px] text-slate-500">
        <Avatar name={who} />
        <strong className="font-medium text-slate-700">{who}</strong>
        <span className="sr-only">{staff ? '(پشتیبانی)' : '(مشتری)'}</span>
        {!staff && message.author?.fullName && <span>ثبت توسط {message.author.fullName}</span>}
        {time}
      </p>
      <p
        dir="auto"
        className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-7 ${
          staff ? 'rounded-tl-md bg-[#4361ef] text-white' : 'rounded-tr-md border border-slate-200 bg-white text-slate-800'
        }`}
      >
        {message.body}
      </p>
    </li>
  );
}

export default function TicketConversation({ ticket, canWrite, onChanged, onPatch, onBack, onToggleDetails, detailsOpen, headingRef }) {
  const id = useId();
  const logRef = useRef(null);
  const textRef = useRef(null);
  const [mode, setMode] = useState('staff');
  const [drafts, setDrafts] = useState({});
  const [nextStatus, setNextStatus] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const draftKey = `${ticket.id}:${mode}`;
  const draft = drafts[draftKey] || '';
  const closed = !TICKET_STATUSES[ticket.status].active;

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ticket.id, ticket.messages.length]);

  useEffect(() => {
    setNextStatus('');
    setError(null);
  }, [ticket.id, mode]);

  const send = async (e) => {
    e?.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const json = await api(`/api/support/tickets/${ticket.number}/messages`, {
        method: 'POST',
        body: { kind: mode, body: draft, status: nextStatus || null },
      });
      setDrafts((d) => ({ ...d, [draftKey]: '' }));
      setNextStatus('');
      onChanged(json.data.ticket, json.message);
      textRef.current?.focus();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  // گروه‌بندی پیام‌ها بر اساس روز (تهران)
  const groups = [];
  for (const m of ticket.messages) {
    const key = dayKey(m.createdAt);
    if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, date: m.createdAt, items: [] });
    groups[groups.length - 1].items.push(m);
  }

  const mode_ = MODES[mode];
  return (
    <section aria-labelledby={`${id}-title`} className="flex min-h-[70dvh] min-w-0 flex-col rounded-2xl border border-[#e3e8f2] bg-white xl:h-[calc(100dvh-235px)] xl:min-h-0">
      <header className="border-b border-slate-100 px-5 py-4">
        <div className="mb-2 flex items-center gap-2 xl:hidden">
          <button onClick={onBack} className={`rounded-md px-1.5 py-1 text-sm text-[#3048c9] hover:bg-[#eef1ff] ${focusRing}`}>
            → بازگشت به فهرست
          </button>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="break-words text-base font-bold text-slate-900 focus:outline-none">
              {ticket.subject}
            </h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <bdi className="font-medium">#{fa(ticket.number)}</bdi>
              <span aria-hidden="true">·</span>
              <span>{requesterLabel(ticket)}</span>
              <span aria-hidden="true">·</span>
              <span>{TICKET_CATEGORIES[ticket.category]}</span>
              <span aria-hidden="true">·</span>
              <span>از طریق {TICKET_CHANNELS[ticket.channel]}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusPill status={ticket.status} />
              <PriorityPill priority={ticket.priority} />
              <SlaPill sla={ticket.sla} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canWrite &&
              (closed ? (
                <Button size="sm" variant="secondary" onClick={() => onPatch({ status: 'open' })}>
                  بازگشایی
                </Button>
              ) : (
                <Button size="sm" variant="success" onClick={() => onPatch({ status: 'resolved' })}>
                  ✓ حل شد
                </Button>
              ))}
            <button
              onClick={onToggleDetails}
              aria-expanded={detailsOpen}
              className={`rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 2xl:hidden ${focusRing}`}
            >
              {detailsOpen ? 'بستن جزئیات' : 'جزئیات و مشتری'}
            </button>
          </div>
        </div>
      </header>

      <div ref={logRef} className="min-h-0 flex-1 overflow-y-auto bg-[#f8f9fc] px-4 py-5 sm:px-6">
        <ol role="log" aria-label="گفت‌وگوی تیکت" className="space-y-4">
          {groups.map((g) => (
            <li key={g.key}>
              <p className="mb-4 flex items-center gap-3 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                {dayFormatter.format(new Date(g.date))}
                <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
              </p>
              <ol className="space-y-4">
                {g.items.map((m) => (
                  <Message key={m.id} message={m} ticket={ticket} />
                ))}
              </ol>
            </li>
          ))}
        </ol>
      </div>

      {canWrite ? (
        <form onSubmit={send} className={`border-t px-4 py-3 sm:px-5 ${mode === 'note' ? 'border-amber-200 bg-amber-50/60' : 'border-slate-100'}`}>
          <div role="radiogroup" aria-label="نوع پیام" className="mb-2 flex flex-wrap gap-1">
            {Object.entries(MODES).map(([key, m]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={mode === key}
                onClick={() => setMode(key)}
                className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${focusRing} ${
                  mode === key
                    ? key === 'note'
                      ? 'bg-amber-200 font-semibold text-amber-900'
                      : 'bg-[#eef1ff] font-semibold text-[#3048c9]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <label htmlFor={`${id}-text`} className="sr-only">
            {mode_.label}
          </label>
          <textarea
            id={`${id}-text`}
            ref={textRef}
            rows={3}
            dir="auto"
            maxLength={LIMITS.body}
            value={draft}
            placeholder={mode_.placeholder}
            onChange={(e) => setDrafts((d) => ({ ...d, [draftKey]: e.target.value }))}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') send();
            }}
            aria-describedby={`${id}-hint`}
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm leading-7 placeholder:text-slate-400 focus:border-[#8ca3ff] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#90a4ff]"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              وضعیت بعد از ثبت
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#90a4ff]"
              >
                <option value="">خودکار ({mode_.auto})</option>
                {Object.entries(TICKET_STATUSES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <span id={`${id}-hint`} className="text-[11px] text-slate-500">
              <kbd className="rounded border border-slate-300 bg-white px-1 font-sans" dir="ltr">
                Ctrl + Enter
              </kbd>{' '}
              برای ثبت
            </span>
            <span className="mr-auto text-[11px] text-slate-500" dir="ltr">
              {fa(draft.length)} / {fa(LIMITS.body)}
            </span>
            <Button type="submit" size="sm" loading={sending} disabled={!draft.trim()}>
              {mode_.submit}
            </Button>
          </div>
          {closed && mode === 'customer' && !nextStatus && (
            <p className="mt-2 text-xs text-slate-600">با ثبت پیام مشتری، تیکت دوباره باز می‌شود.</p>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </form>
      ) : (
        <p className="border-t border-slate-100 px-5 py-4 text-center text-sm text-slate-500">فقط امکان مشاهده دارید.</p>
      )}
    </section>
  );
}
