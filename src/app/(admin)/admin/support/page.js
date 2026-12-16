'use client';

import { useEffect, useRef, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';
import { categories, examples, filterTickets, messageTime, statuses } from './tickets';

const field = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';
const card = 'min-w-0 rounded-2xl bg-white shadow-[0_3px_18px_rgba(22,39,82,0.06)]';
const tabs = { all: { label: 'همه' }, ...statuses };

function NewTicket({ onCreate }) {
  const dialog = useRef(null);
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (key) => data.get(key).trim();
    onCreate({
      name: value('name'), subject: value('subject'), category: value('category'), status: 'open',
      messages: [{ text: value('message'), time: messageTime() }],
    });
    e.currentTarget.reset();
    dialog.current.close();
  }

  return <>
    <Button onClick={() => dialog.current.showModal()}>+ تیکت جدید</Button>
    <dialog ref={dialog} aria-labelledby="ticket-form-title"
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-2xl p-6 text-slate-800 shadow-xl backdrop:bg-slate-950/40">
      <form className="space-y-4 text-sm" onSubmit={submit}>
        <h2 id="ticket-form-title" className="font-bold text-base">تیکت جدید</h2>
        <label className="block">نام کاربر
          <input name="name" required maxLength={70} pattern=".*\S.*" className={field + ' mt-1.5'} />
        </label>
        <label className="block">دسته‌بندی
          <select name="category" className={field + ' mt-1.5'}>
            {categories.map(category => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="block">موضوع
          <input name="subject" required maxLength={100} pattern=".*\S.*" className={field + ' mt-1.5'} />
        </label>
        <label className="block">متن درخواست
          <textarea name="message" rows={4} required maxLength={2000}
            onInput={e => e.target.setCustomValidity(e.target.value.trim() ? '' : 'متن درخواست را بنویسید.')}
            className={field + ' mt-1.5'} />
        </label>
        <p className="text-xs text-slate-500">این تیکت آزمایشی است. اطلاعات شخصی وارد نکنید.</p>
        <div className="flex gap-2">
          <Button type="submit">افزودن تیکت</Button>
          <Button variant="secondary" onClick={() => dialog.current.close()}>انصراف</Button>
        </div>
      </form>
    </dialog>
  </>;
}

function Conversation({ ticket, draft, setDraft, onChange, onBack }) {
  const thread = useRef(null);
  useEffect(() => {
    thread.current.scrollTop = thread.current.scrollHeight;
  }, [ticket.id, ticket.messages.length]);

  const closed = ticket.status === 'closed';
  function reply(e) {
    e.preventDefault();
    if (!draft.trim() || closed) return;
    const message = { text: draft.trim(), staff: true, time: messageTime() };
    onChange({ ...ticket, messages: [...ticket.messages, message], status: 'answered' });
    setDraft('');
  }

  return <section className={card + ' flex flex-col'} aria-label="گفت‌وگوی تیکت">
    <div className="border-b border-slate-100 p-5">
      <button onClick={onBack} className="mb-4 text-blue-700 text-sm lg:hidden">→ بازگشت به تیکت‌ها</button>
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div className="min-w-0">
          <h2 className="text-base font-bold break-words">{ticket.subject}</h2>
          <p className="mt-2 text-xs text-slate-500 break-words">
            <bdi>#{toPersianDigits(ticket.id)}</bdi> · {ticket.category} · {ticket.name}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => onChange({ ...ticket, status: closed ? 'open' : 'closed' })}>
          {closed ? 'بازگشایی تیکت' : 'بستن تیکت'}
        </Button>
      </div>
    </div>
    <div ref={thread} role="log" aria-label="پیام‌ها" className="flex-1 min-h-60 max-h-[48dvh] overflow-y-auto p-5 space-y-5">
      {ticket.messages.map((message, index) => (
        <div key={index} className={'flex flex-col gap-1.5 ' + (message.staff ? 'items-end' : 'items-start')}>
          <div className="flex items-center gap-2 text-xs text-slate-500 max-w-full">
            <strong className="text-slate-700 truncate">{message.staff ? 'پشتیبانی' : ticket.name}</strong>
            <time>{message.time}</time>
          </div>
          <p dir="auto" className={'max-w-[90%] sm:max-w-[80%] whitespace-pre-wrap break-words px-4 py-3 text-sm leading-7 rounded-2xl ' +
            (message.staff ? 'bg-[#4361ef] text-white rounded-tl-sm' : 'bg-slate-100 text-slate-800 rounded-tr-sm')}>
            {message.text}
          </p>
        </div>
      ))}
    </div>
    {closed ? <p className="p-5 border-t text-center text-sm text-slate-500">برای ثبت پاسخ، تیکت را بازگشایی کنید.</p> :
      <form onSubmit={reply} className="mx-5 mb-5 border border-slate-200 rounded-xl p-3 focus-within:ring-2 focus-within:ring-blue-100">
        <textarea value={draft} onChange={e => setDraft(e.target.value)} aria-label="پاسخ به تیکت"
          placeholder="پاسخ خود را بنویسید…" className="w-full outline-none text-sm leading-6 resize-none" rows={3} maxLength={2000} />
        <div className="flex justify-between items-center">
          <span dir="ltr" className="text-xs text-slate-400">{toPersianDigits(draft.length)} / ۲۰۰۰</span>
          <Button type="submit" disabled={!draft.trim()}>ثبت پاسخ</Button>
        </div>
      </form>}
  </section>;
}

export default function SupportPage() {
  const [tickets, setTickets] = useState(examples);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [selected, setSelected] = useState(examples[0].id);
  const [showThread, setShowThread] = useState(false);
  const [drafts, setDrafts] = useState({});
  const visible = filterTickets(tickets, tab === 'all' ? '' : tab, query);
  const current = visible.find(item => item.id === selected) || visible[0];

  function open(id) {
    setSelected(id);
    setShowThread(true);
  }

  function update(ticket) {
    setTickets(prev => [ticket, ...prev.filter(item => item.id !== ticket.id)]);
    setSelected(ticket.id);
    if (tab !== 'all') setTab(ticket.status);
  }

  function create(ticket) {
    const id = Math.max(...tickets.map(item => item.id)) + 1;
    setTickets(prev => [{ ...ticket, id }, ...prev]);
    setQuery('');
    setTab('all');
    open(id);
  }

  return <AdminLayout title="پشتیبانی">
    <div className="flex flex-wrap gap-3 items-center justify-between mb-5">
      <p className="text-xs leading-6 text-slate-500">
        <span className="inline-block text-blue-700 bg-blue-100/70 rounded-md px-2 ml-2 font-medium">نسخه نمایشی</span>
        پیام‌ها ارسال نمی‌شوند و با بارگذاری دوباره، تیکت‌های نمونه برمی‌گردند.
      </p>
      <NewTicket onCreate={create} />
    </div>
    <div className="grid gap-5 lg:grid-cols-[minmax(325px,36%)_minmax(0,1fr)]">
      <section className={card + (showThread && current ? ' hidden lg:block' : '')} aria-label="فهرست تیکت‌ها">
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">تیکت‌ها</h2>
            <span className="text-xs text-slate-500">{toPersianDigits(visible.length)} تیکت</span>
          </div>
          <input className={field} type="search" value={query} onChange={e => { setQuery(e.target.value); setShowThread(false); }}
            aria-label="جست‌وجوی تیکت" placeholder="شماره تیکت، موضوع یا نام کاربر…" />
          <div className="flex flex-wrap gap-1 text-xs" role="group" aria-label="وضعیت تیکت">
            {Object.entries(tabs).map(([key, status]) => <button key={key} aria-pressed={tab === key}
              onClick={() => { setTab(key); setShowThread(false); }} className={'rounded-lg px-2 py-2 transition-colors ' +
                (tab === key ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-500 hover:bg-slate-50')}>
              {status.label}
            </button>)}
          </div>
        </div>
        <div className="max-h-[62dvh] overflow-y-auto border-t border-slate-100 divide-y divide-slate-100">
          {visible.map(ticket => {
            const status = statuses[ticket.status];
            const active = ticket.id === current.id;
            return <button key={ticket.id} onClick={() => open(ticket.id)} aria-pressed={active}
              className={'w-full text-right px-4 py-4 border-r-[3px] transition-colors ' +
                (active ? 'border-[#4361ef] bg-[#f0f4ff]' : 'border-transparent hover:bg-slate-50')}>
              <span className="flex items-center justify-between gap-2">
                <strong className="truncate text-sm">{ticket.subject}</strong>
                <time className="text-xs text-slate-500">{ticket.messages.at(-1).time}</time>
              </span>
              <span className="block text-xs text-slate-500 truncate my-2">{ticket.messages.at(-1).text}</span>
              <span className="flex items-center justify-between gap-2 text-xs text-slate-600">
                <span className="truncate">{ticket.name} · <bdi>#{toPersianDigits(ticket.id)}</bdi></span>
                <span className="shrink-0"><Badge variant={status.variant}>{status.label}</Badge></span>
              </span>
            </button>;
          })}
          {!current && <div className="text-center py-10 text-sm text-slate-500">
            تیکتی پیدا نشد.
            <button className="block mx-auto mt-3 text-blue-700" onClick={() => { setTab('all'); setQuery(''); }}>نمایش همه تیکت‌ها</button>
          </div>}
        </div>
      </section>
      {current ? <div className={showThread ? 'min-w-0 grid' : 'min-w-0 hidden lg:grid'}>
        <Conversation ticket={current} draft={drafts[current.id] || ''}
          setDraft={value => setDrafts(prev => ({ ...prev, [current.id]: value }))}
          onBack={() => setShowThread(false)} onChange={update} />
      </div> : <p className={card + ' hidden lg:grid place-items-center text-sm text-slate-500'}>برای مشاهده گفت‌وگو، یک تیکت انتخاب کنید.</p>}
    </div>
  </AdminLayout>;
}
