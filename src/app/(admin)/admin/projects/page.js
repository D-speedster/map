'use client';

import { useEffect, useRef, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import { getTehranGregorianDateString, toPersianDigits } from '@/lib/jalali';
import { formatJalaliDate } from '@/lib/sales-utils';
import ProjectDialog, { StateBadge } from './ProjectDialog';
import { filterProjects, filterTokens, invoices, plans, projectState, sampleProjects, states, tokenState, usable } from './model';
import './projects.css';

const defaults = { search: '', status: '', plan: '', invoice: '', sort: 'newest' };
const fa = n => n.toLocaleString('fa-IR');
const icons = [
  'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6',
  'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  'M11 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M10 13l10-10m-4 4 3 3m-6 0 2 2',
];

function Usage({ project }) {
  const max = plans[project.plan];
  const percent = Math.round(project.used / max * 100);
  return <div className="min-w-24" title={fa(project.used) + ' از ' + fa(max) + ' درخواست'}>
    <div dir="ltr" className="flex items-center justify-between gap-2 text-xs">
      <span>{fa(percent)}٪</span><span className="text-slate-500">{fa(project.used)} / {fa(max)}</span>
    </div>
    <div className="h-1.5 mt-2 rounded-full bg-slate-100 overflow-hidden">
      <div className={percent >= 90 ? 'bg-orange-400 h-full' : 'bg-[#4361ef] h-full'} style={{ width: Math.min(percent, 100) + '%' }} />
    </div>
  </div>;
}

function ProjectName({ project, onOpen }) {
  return <button className="text-right group flex items-center gap-2" onClick={onOpen}>
    <span className="w-9 h-9 rounded-xl grid place-items-center bg-indigo-50 text-indigo-600 font-bold print:hidden">{project.name[0]}</span>
    <span>
      <strong className="block text-blue-700 max-w-36 truncate group-hover:underline" title={project.name}>{project.name}</strong>
      <bdi className="block text-xs text-slate-500 mt-1">#{project.code}</bdi>
    </span>
  </button>;
}

const columns = ['پروژه / کد', 'کاربر / موبایل', 'پلن / اعتبار', 'مصرف امروز', 'فاکتور', 'وضعیت', 'توکن‌ها'];
const tokenColumns = ['نام توکن', 'پروژه / کد', 'سرویس‌های مجاز', 'تاریخ انقضا', 'وضعیت'];

export default function ProjectsPage() {
  const [today, setToday] = useState(getTehranGregorianDateString);
  const [projects, setProjects] = useState(() => sampleProjects(today));
  const nextCode = useRef(Math.max(...projects.map(p => p.code)) + 1);
  const [filters, setFilters] = useState(defaults);
  const [tokensView, setTokensView] = useState(false);
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    return () => clearInterval(timer);
  }, []);

  const selected = projects.find(p => p.code === modal?.code);
  const rows = tokensView ? filterTokens(projects, filters, today) : filterProjects(projects, filters, today);
  const counts = projects.map(p => projectState(p, today));
  const activeTokens = p => p.tokens.filter(t => usable(tokenState(p, t, today))).length;
  const cards = [
    ['همه پروژه‌ها', projects.length, 'text-blue-600 bg-blue-50', ''],
    ['پروژه‌های فعال', counts.filter(usable).length, 'text-emerald-600 bg-emerald-50', 'usable'],
    ['انقضا در ۷ روز آینده', counts.filter(s => s === 'soon').length, 'text-orange-600 bg-orange-50', 'soon'],
    ['توکن‌های فعال', projects.reduce((n, p) => n + activeTokens(p), 0), 'text-violet-600 bg-violet-50', 'usable'],
  ];
  const totalPages = Math.max(1, Math.ceil(rows.length / 10));
  const currentPage = Math.min(page, totalPages);

  function change(patch, view = tokensView) {
    setFilters(prev => ({ ...prev, ...patch }));
    setTokensView(view);
    setPage(1);
    setMessage('');
  }

  function save(project, stay = false) {
    const creating = !project.code;
    const updated = creating ? { ...project, enabled: true, code: nextCode.current++, used: 0, tokens: [] } : project;
    setProjects(prev => creating ? [updated, ...prev] : prev.map(p => p.code === updated.code ? updated : p));
    if (stay) setMessage('');
    if (!stay) {
      change(defaults, false);
      setMessage(creating ? 'پروژه ایجاد شد.' : 'تغییرات پروژه ثبت شد.');
      setModal(creating ? { code: updated.code, view: 'details' } : null);
    }
  }

  function select(key, label, options) {
    return <select value={filters[key]} aria-label={label} onChange={e => change({ [key]: e.target.value })}>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>;
  }

  return <AdminLayout title="پروژه‌ها و توکن‌ها">
    <div className="projects-page space-y-5">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <p className="text-xs leading-6 text-slate-500"><span className="font-semibold text-blue-700 bg-blue-50 rounded-md px-2 py-1 ml-2">نسخه نمایشی</span>
          پروژه‌ها و توکن‌ها آزمایشی‌اند و با بارگذاری دوباره به حالت اولیه برمی‌گردند.
        </p>
        <div className="flex gap-2 print:hidden">
          <Button variant="secondary" onClick={() => window.print()}>چاپ فهرست</Button>
          <Button onClick={() => setModal({ view: 'edit' })}>+ پروژه جدید</Button>
        </div>
      </div>
      <div className="report-grid print:hidden">
        {cards.map(([label, count, color, status], i) => <button key={label} type="button"
          className="report-card metric col-span-2 flex flex-wrap items-center justify-between gap-2 text-right"
          onClick={() => change({ ...defaults, status }, i === 3)}>
          <span><span className="block text-xs text-slate-500">{label}</span>
            <strong className="block text-2xl mt-2">{fa(count)}</strong></span>
          <span className={'p-2.5 rounded-xl ' + color}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[i]} /></svg>
          </span>
        </button>)}
      </div>
      <section className="bg-white rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 border-b border-slate-100 flex justify-between items-center flex-wrap gap-2">
          <div className="flex gap-6 text-sm font-semibold">
            {['پروژه‌ها', 'توکن‌ها'].map((label, index) => <button key={label} aria-pressed={tokensView === !!index}
              onClick={() => change(defaults, !!index)}
              className={'py-4 border-b-2 ' + (tokensView === !!index ? 'text-blue-700 border-blue-600' : 'text-slate-500 border-transparent print:hidden')}>
              {label}
            </button>)}
          </div>
          <span className="text-xs text-slate-500">{fa(rows.length)} نتیجه</span>
        </div>
        <div className="project-filters print:hidden">
          <input type="search" aria-label="جست‌وجو" value={filters.search} onChange={e => change({ search: e.target.value })}
            placeholder={tokensView ? 'نام توکن، سرویس، پروژه یا کد…' : 'پروژه، کد، کاربر، ایمیل یا موبایل…'} />
          {select('status', 'وضعیت', [['', 'همه وضعیت‌ها'], ['usable', 'فعال و نزدیک انقضا'],
            ...Object.entries(states).filter(([key]) => tokensView || key !== 'revoked').map(([key, [title]]) => [key, title])])}
          {select('plan', 'پلن', [['', 'همه پلن‌ها'], ...Object.keys(plans).map(name => [name, name])])}
          {!tokensView && select('invoice', 'فاکتور', [['', 'همه فاکتورها'], ...invoices.map(name => [name, name])])}
          {select('sort', 'مرتب‌سازی', [['newest', 'کد پروژه نزولی'], ['expiry', 'نزدیک‌ترین انقضا'], ['name', 'نام پروژه'], ['usage', 'بیشترین مصرف']])}
          <button type="button" className="text-blue-700 text-xs p-2 disabled:text-slate-400" onClick={() => change(defaults)}
            disabled={Object.keys(defaults).every(k => filters[k] === defaults[k])}>پاک کردن</button>
        </div>
        {message && <p role="status" className="text-sm text-emerald-700 px-5 pb-3">{message}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-right whitespace-nowrap">
            <thead className="bg-slate-50 text-xs">
              <tr>{(tokensView ? tokenColumns : columns).map(label => <th key={label}>{label}</th>)}<th className="print:hidden">عملیات</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, i) => {
                const p = tokensView ? row.project : row;
                const open = () => setModal({ code: p.code, view: 'details' });
                const outside = Math.floor(i / 10) + 1 !== currentPage;
                return <tr key={tokensView ? row.token.value : p.code} className={outside ? 'hidden print:table-row' : ''}>
                  {tokensView ? <>
                    <td><strong className="block max-w-40 truncate">{row.token.name}</strong>
                      <bdi className="text-xs text-slate-500">••••{row.token.value.slice(-5)}</bdi></td>
                    <td><ProjectName project={p} onOpen={open} /></td>
                    <td><span className="block max-w-60 truncate" title={row.token.services.join('، ')}>{row.token.services.join('، ')}</span></td>
                    <td>{formatJalaliDate(row.expiry)}</td>
                    <td><StateBadge state={row.state} /></td>
                  </> : <>
                    <td><ProjectName project={p} onOpen={open} /></td>
                    <td><span className="block max-w-48 truncate">{p.owner}</span>
                      <span className="block max-w-48 truncate text-xs text-slate-500" title={p.email}><bdi>{p.email}</bdi></span>
                      <bdi className="text-xs text-slate-500">{p.mobile}</bdi></td>
                    <td>{p.plan}<span className="block text-xs text-slate-500 mt-1">{formatJalaliDate(p.expiry)}</span></td>
                    <td><Usage project={p} /></td>
                    <td><Badge variant={['success', 'warning', 'danger'][invoices.indexOf(p.invoice)]}>{p.invoice}</Badge></td>
                    <td><StateBadge state={projectState(p, today)} /></td>
                    <td><button className="text-blue-700 text-xs" onClick={open}>{toPersianDigits(activeTokens(p))} از {toPersianDigits(p.tokens.length)}</button></td>
                  </>}
                  <td className="print:hidden"><button className="text-blue-700 text-xs font-medium hover:underline" onClick={open}>مدیریت ←</button></td>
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
      {modal && <ProjectDialog key={modal.code || 'new'} project={selected} initialView={modal.view} today={today}
        onSave={save} onClose={() => setModal(null)} onDelete={() => {
          setProjects(prev => prev.filter(p => p.code !== selected.code));
          setModal(null);
          setMessage('پروژه آزمایشی حذف شد.');
        }} />}
    </div>
  </AdminLayout>;
}
