'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { canAccess } from '@/lib/access';
import { acceptManualInput } from '@/lib/manual-input';

const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  key: 'M11 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M10 13l10-10m-4 4 3 3m-6 0 2 2',
  chart: 'M3 20h18M6 16v-5m6 5V4m6 12V8',
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  shield: 'M12 3 3 6v6q0 6 9 10 9-4 9-10V6z',
  document: 'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4',
  tag: 'M3 3h9l10 10-9 9L3 12z M8 8h.1',
  support: 'M3 14v-3a9 9 0 0 1 18 0v5a4 4 0 0 1-4 4h-3 M3 11h4v7H5a2 2 0 0 1-2-2z M21 11h-4v7h2 M11 20h3',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15m6-12v15',
  list: 'M4 5h16M4 12h12M4 19h8',
  receipt: 'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 15l6-7 M9 8.5h.1 M15 14.5h.1',
};

const sections = [
  ['', [['داشبورد', 'grid', '/admin']]],
  ['مشتریان', [
    ['مشتریان', 'user', '/admin/sales', 'sales'],
    ['زمان‌بندی اشتراک‌ها', 'clock', '/admin/sales/schedule', 'sales'],
    ['پروژه‌ها و توکن‌ها', 'key', '/admin/projects'],
  ]],
  ['سرویس‌ها', [
    ['تست سرویس‌ها', 'map', '/admin/service-tester'],
    ['مصرف API', 'chart'], ['وضعیت سرویس‌ها', 'pulse', '/admin/service-status'],
  ]],
  ['مالی', [
    ['فاکتورها', 'document', '/admin/invoices'],
    ['فاکتور مالیاتی', 'receipt', '/admin/tax-invoices', 'tax'],
    ['کد تخفیف', 'tag', '/admin/discounts', 'sales'],
  ]],
  ['سیستم', [
    ['مدیریت دسترسی‌ها', 'shield', '/admin/users', 'users'],
    ['گزارش فعالیت', 'list'],
    ['پشتیبانی و تیکت‌ها', 'support', '/admin/support', 'support'],
  ]],
];

export default function Sidebar({ isOpen, onClose, onOpen }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const search = useRef(null);
  useEffect(() => {
    setQuery('');
  }, [pathname]);
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 1024) onOpen();
        search.current?.focus();
      }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onOpen, onClose]);

  const selected = sections.flatMap(([, items]) => items).map(([, , href]) => href)
    .filter((href) => href && (pathname === href || pathname.startsWith(href + '/')))
    .sort((a, b) => b.length - a.length)[0];
  const groups = sections.map(([title, items]) => [title, items.filter(([label]) =>
    label.toLowerCase().includes(query.trim().toLowerCase()))]).filter(([, items]) => items.length);

  return <>
    {isOpen && <button aria-label="بستن منو" className="fixed inset-0 bg-slate-950/40 z-30 lg:hidden" onClick={onClose} />}
    <aside className={'panel-sidebar fixed lg:static inset-y-0 right-0 z-40 lg:flex flex-col shrink-0 ' + (isOpen ? 'flex' : 'hidden')}>
      <div className="sidebar-brand relative flex shrink-0 items-center justify-center mb-3">
        <Link href="/admin" className="relative rounded-md"><img src="/map-logo.svg" alt="مپ، صفحه‌ی داشبورد" width="102" height="36" /></Link>
        <button type="button" onClick={onClose} aria-label="بستن منو" className="absolute left-2 lg:hidden w-7 h-7 text-xl">×</button>
      </div>
      <form role="search" autoComplete="off" onSubmit={(e) => e.preventDefault()}
        className="flex items-center px-3 rounded-lg bg-slate-100 mb-3">
        <input ref={search} type="search" name="admin-menu-search" autoComplete="off" spellCheck={false}
          value={query} onChange={(e) => {
            const input = e.currentTarget;
            if (acceptManualInput(input, query)) setQuery(input.value);
          }}
          className="min-w-0 flex-1 bg-transparent py-2 text-xs text-slate-900 placeholder:text-slate-500 outline-none"
          aria-label="جست‌وجو در منو" placeholder="جست‌وجو در منو..." />
        <kbd dir="ltr" className="text-xs text-slate-500">Ctrl K</kbd>
      </form>
      <nav className="panel-sidebar-nav min-h-0 flex-1" aria-label="منوی مدیریت">
        {!groups.length && <p className="text-xs p-2">گزینه‌ای پیدا نشد</p>}
        {groups.map(([title, items]) => <section key={title} aria-label={title || undefined}>
          {items.map(([label, icon, href, module, mode]) => {
            const enabled = href && (!module || canAccess(session?.user, module, mode));
            const content = <><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[icon]} /></svg>{label}</>;
            return enabled
              ? <Link key={label} href={href} onClick={onClose} aria-current={href === selected ? 'page' : undefined}>{content}</Link>
              : <button key={label} disabled title={href ? 'دسترسی ندارید' : 'هنوز در دسترس نیست'}>{content}</button>;
          })}
        </section>)}
      </nav>
    </aside>
  </>;
}
