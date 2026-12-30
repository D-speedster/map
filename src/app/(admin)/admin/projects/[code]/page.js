'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import { formatJalaliDate } from '@/lib/sales-utils';
import ProjectDialog, { StateBadge, TokenCard } from '../ProjectDialog';
import { projectState, filterTokens, states, usable } from '../model';
import { useCustomerProjects } from '../useCustomerProjects';
import ProjectSummary from '../ProjectSummary';
import UsageReports from '../UsageReports';
import '../projects.css';

const fa = n => n.toLocaleString('fa-IR');
const defaultTokenFilters = { search: '', status: '', sort: '' };

export default function ProjectDetailsPage() {
  const { code } = useParams();
  const customer = useSearchParams().get('customer');
  const { projects, today, error, refresh } = useCustomerProjects(code, customer);
  const project = projects?.[0];
  return <AdminLayout title="جزئیات پروژه">
    <div className="projects-page space-y-5">
      <Link href="/admin/projects" className="text-sm text-brand-700 hover:underline">بازگشت به مدیریت پروژه‌ها</Link>
      {project ? <Details key={project.id + ':' + project.code} customer={project} today={today} refresh={refresh} /> :
        <div role="status" className="bg-white rounded-2xl p-6 text-sm">
          {error || 'در حال دریافت اطلاعات پروژه…'}
          {error && <Button onClick={refresh}>تلاش مجدد</Button>}
        </div>}
    </div>
  </AdminLayout>;
}

function Details({ customer, today, refresh }) {
  const storageKey = 'demo-tokens:' + customer.id + ':' + customer.code;
  const [keys, setKeys] = useState(() => {
    try {
      const list = JSON.parse(sessionStorage.getItem(storageKey));
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  });
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(false);
  const [filters, setFilters] = useState(defaultTokenFilters);
  const project = { ...customer, tokens: keys };
  const state = projectState(project, today);
  const tokens = filterTokens(project, filters, today);

  useEffect(() => {
    if (window.location.hash === '#keys') document.getElementById('keys')?.scrollIntoView();
  }, []);

  function saveTokens(next) {
    setKeys(next);
    setNotice('');
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { setNotice('ذخیره در مرورگر ممکن نشد. تغییرات تا بارگذاری مجدد باقی می‌مانند.'); }
  }

  return <>
    <section className="bg-white rounded-2xl p-5 space-y-5">
      <div className="flex items-center flex-wrap gap-3">
        <h2 className="text-lg font-semibold">{project.name} <bdi className="text-sm text-slate-500">#{project.code}</bdi></h2>
        <StateBadge state={state} />
        <Link className="mr-auto text-sm text-brand-700 hover:underline" href={'/admin/sales/' + project.id}>
          مدیریت مشتری، اشتراک و پرداخت‌ها ←
        </Link>
      </div>
    </section>
    <ProjectSummary project={project} today={today} refresh={refresh} />
    <section id="keys" className="bg-white rounded-2xl p-5 scroll-mt-4">
      <div className="flex flex-wrap gap-3 items-center justify-between mb-3">
        <h2 className="font-semibold">کلید دسترسی · توکن‌های آزمایشی ({fa(keys.length)})</h2>
        <Button size="sm" disabled={!usable(state)} onClick={() => setDialog(true)}>+ توکن آزمایشی</Button>
      </div>
      <p className="text-xs text-slate-500 mb-3">کلید واقعی پروژه در دسترس نیست. توکن‌های آزمایشی فقط در همین تب ذخیره می‌شوند و در مپ اعتبار ندارند.</p>
      {notice && <p role="status" className="text-xs mb-3">{notice}</p>}
      {!usable(state) && <p className="text-xs text-amber-800">ساخت توکن نیاز به اشتراک فعال با تاریخ اعتبار مشخص دارد.</p>}
      {project.tokens.length > 0 && (
        <div className="project-filters print:hidden">
          <input type="search" aria-label="جست‌وجوی توکن" placeholder="نام توکن یا سرویس…" value={filters.search}
            onChange={e => setFilters({ ...filters, search: e.target.value })} />
          <select aria-label="وضعیت توکن" value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
            <option value="">همه وضعیت‌ها</option>
            <option value="usable">فعال و نزدیک انقضا</option>
            {Object.entries(states).map(([key, [title]]) => <option key={key} value={key}>{title}</option>)}
          </select>
          <select aria-label="ترتیب توکن‌ها" value={filters.sort} onChange={e => setFilters({ ...filters, sort: e.target.value })}>
            <option value="">ترتیب ثبت</option>
            <option value="expiry">نزدیک‌ترین انقضا</option>
          </select>
        </div>
      )}
      {tokens.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {tokens.map(({ token, expiry, state: tokenStatus }) => (
            <TokenCard
              key={token.value}
              token={token}
              expiry={expiry}
              state={tokenStatus}
              onChange={next => saveTokens(keys.map(t => t === token ? next : t))}
            />
          ))}
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">{project.tokens.length ? 'توکنی با این مشخصات پیدا نشد.' : 'هنوز توکنی برای این پروژه ساخته نشده است.'}</p>
      )}
    </section>
    <UsageReports project={project} today={today} />
    {dialog && usable(state) && <ProjectDialog project={project} today={today} onClose={() => setDialog(false)}
      onSave={token => {
        saveTokens([token, ...keys]);
        setFilters(defaultTokenFilters);
        setDialog(false);
      }} />}
  </>;
}
