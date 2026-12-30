'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { flushSync } from 'react-dom';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import { formatJalaliDate } from '@/lib/sales-utils';
import { accountTypeLabel } from '@/lib/account-types';
import { StateBadge } from './ProjectDialog';
import { filterProjects, projectState, states, usable } from './model';
import { useCustomerProjects } from './useCustomerProjects';
import './projects.css';

const defaults = { search: '', status: '', plan: '', accountType: '', sort: 'newest' };
const fa = n => n.toLocaleString('fa-IR');
const icons = [
  'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6',
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M10 9v6m4-6v6',
];

const columns = ['مشتری / کد پروژه', 'پلن', 'شروع اشتراک', 'پایان اعتبار', 'سقف روزانه', 'وضعیت اشتراک'];

export default function ProjectsPage() {
  const { projects = [], today, loading, error, refresh } = useCustomerProjects();
  const [filters, setFilters] = useState(defaults);
  const [printing, setPrinting] = useState(false);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  const rows = filterProjects(projects, filters, today);
  const counts = projects.map(p => projectState(p, today));
  const plans = [...new Set(projects.map(p => p.plan).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fa'));
  const types = [...new Set(projects.map(p => p.accountType).filter(Boolean))].sort();
  const cards = [
    ['همه پروژه‌ها', projects.length, 'text-brand-700 bg-brand-50', ''],
    ['پروژه‌های فعال', counts.filter(usable).length, 'text-emerald-600 bg-emerald-50', 'usable'],
    ['انقضا در ۷ روز آینده', counts.filter(s => s === 'soon').length, 'text-orange-600 bg-orange-50', 'soon'],
    ['اشتراک‌های منقضی', counts.filter(s => s === 'expired').length, 'text-slate-600 bg-slate-100', 'expired'],
  ];
  const totalPages = Math.max(1, Math.ceil(rows.length / 20));
  const currentPage = Math.min(page, totalPages);

  function change(patch) {
    setFilters(prev => ({ ...prev, ...patch }));
    setPage(1);
  }

  function select(key, label, options) {
    return <select value={filters[key]} aria-label={label} onChange={e => change({ [key]: e.target.value })}>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>;
  }

  if (loading || error) return <AdminLayout title="مدیریت پروژه‌ها">
    <div role="status" className="bg-white rounded-2xl p-6 text-sm">{error || "در حال دریافت پروژه‌ها…"}
      {error && <Button onClick={refresh}>تلاش مجدد</Button>}
    </div>
  </AdminLayout>;

  return <AdminLayout title="مدیریت پروژه‌ها">
    <div className="projects-page space-y-5">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <p className="text-xs text-slate-600">پروژه‌های ثبت‌شده در <Link href="/admin/sales" className="text-brand-700 underline">مدیریت مشتریان</Link></p>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link href="/admin/sales/mapir" className="text-sm text-brand-700">پروژه‌های مپ بر اساس کاربر</Link>
          <Button variant="secondary" onClick={refresh}>به‌روزرسانی</Button>
          <Button onClick={() => window.print()}>چاپ فهرست</Button>
        </div>
      </div>
      <div className="report-grid print:hidden">
        {cards.map(([label, count, color, status], i) => <button key={label} type="button"
          className="report-card metric col-span-2 flex flex-wrap items-center justify-between gap-2 text-right"
          onClick={() => change({ ...defaults, status })}>
          <span><span className="block text-xs text-slate-500">{label}</span>
            <strong className="block text-2xl mt-2">{fa(count)}</strong></span>
          <span className={'p-2.5 rounded-xl ' + color}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[i]} /></svg>
          </span>
        </button>)}
      </div>
      <section className="bg-white rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 border-b border-slate-100 flex justify-between items-center flex-wrap gap-2">
          <h2 className="py-4 text-sm font-semibold">فهرست پروژه‌ها</h2>
          <span className="text-xs text-slate-500">{fa(rows.length)} نتیجه</span>
        </div>
        <div className="project-filters print:hidden">
          <input type="search" aria-label="جست‌وجو" value={filters.search} onChange={e => change({ search: e.target.value })}
            placeholder="نام مشتری یا کد پروژه…" />
          {select('status', 'وضعیت', [['', 'همه وضعیت‌ها'], ['usable', 'فعال و نزدیک انقضا'],
            ...Object.entries(states).filter(([key]) => !['revoked', 'paused'].includes(key)).map(([key, [title]]) => [key, title])])}
          {select('plan', 'پلن', [['', 'همه پلن‌ها'], ['__missing__', 'بدون پلن'], ...plans.map(name => [name, name])])}
          {select('accountType', 'نوع حساب', [['', 'همه انواع حساب'], ...types.map(t => ['=' + t, accountTypeLabel(t)]), ['unknown', 'نوع نامشخص']])}
          {select('sort', 'مرتب‌سازی', [['newest', 'کد پروژه نزولی'], ['expiry', 'نزدیک‌ترین انقضا'], ['name', 'نام مشتری']])}
          <button type="button" className="text-brand-700 text-xs p-2 disabled:text-slate-400" onClick={() => change(defaults)}
            disabled={Object.keys(defaults).every(k => filters[k] === defaults[k])}>پاک کردن</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right whitespace-nowrap">
            <thead className="bg-slate-50 text-xs">
              <tr>{columns.map(label => <th key={label}>{label}</th>)}<th className="print:hidden">عملیات</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(printing ? rows : rows.slice((currentPage - 1) * 20, currentPage * 20)).map(p => {
                const href = '/admin/projects/' + p.code + '?customer=' + encodeURIComponent(p.id);
                return <tr key={p.id}>
                  <td><Link prefetch={false} href={href} className="font-semibold text-brand-700 hover:underline">
                    <span className="block max-w-56 truncate" title={p.name}>{p.name}</span>
                    <span className="text-xs text-slate-500"><bdi>#{p.code}</bdi> · {accountTypeLabel(p.accountType)}</span>
                  </Link></td>
                  <td>{p.plan || '—'}</td>
                  <td>{formatJalaliDate(p.start) || '—'}</td>
                  <td>{formatJalaliDate(p.expiry) || '—'}</td>
                  <td>{p.quota == null ? '—' : fa(p.quota)}</td>
                  <td><StateBadge state={projectState(p, today)} /></td>
                  <td className="print:hidden">
                    <Link prefetch={false} className="text-brand-700 text-xs hover:underline" href={href}>جزئیات</Link>
                    <Link prefetch={false} className="mr-4 text-brand-700 text-xs hover:underline" href={href + '#keys'}>مدیریت توکن</Link>
                    <Link prefetch={false} className="mr-4 text-brand-700 text-xs hover:underline" href={'/admin/sales/mapir?client=' + p.code}>پلن‌های مپ</Link>
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
          {!rows.length && <div className="text-center text-sm text-slate-500 py-12">نتیجه‌ای با این مشخصات پیدا نشد.</div>}
        </div>
        {totalPages > 1 && <div className="flex items-center justify-end gap-3 p-4 border-t text-xs print:hidden">
          <Button variant="secondary" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>قبلی</Button>
          {fa(currentPage)} از {fa(totalPages)}
          <Button variant="secondary" size="sm" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>بعدی</Button>
        </div>}
      </section>
    </div>
  </AdminLayout>;
}
