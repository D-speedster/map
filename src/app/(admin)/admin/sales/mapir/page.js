'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import { accountTypeLabel } from '@/lib/account-types';
import { formatJalaliDate, normalizeDigits } from '@/lib/sales-utils';

const route = '/admin/sales/mapir';
const views = {
  users: { title: 'کاربران', columns: { name: 'نام', email: 'ایمیل', mobile: 'موبایل', account_type: 'نوع حساب', company: 'سازمان', is_disabled: 'وضعیت' } },
  apps: { title: 'پروژه‌ها', columns: { id: 'کد پروژه', name: 'نام پروژه', plan_id: 'شناسه پلن', to_date: 'پایان اعتبار', is_disabled: 'وضعیت' } },
  plans: { title: 'پلن‌ها', columns: { id: 'کد پلن', name: 'نام پلن', request_per_day: 'سقف روزانه', cost_per_month: 'هزینه ماهانه', max_projects_count: 'سقف پروژه‌ها' } },
};

function display(key, value) {
  if (value == null || value === '') return '—';
  if (key === 'account_type') return accountTypeLabel(value);
  if (key === 'to_date') return formatJalaliDate(value) || '—';
  if (key === 'is_disabled') {
    if ([true, 1, '1', 'true'].includes(value)) return 'غیرفعال';
    if ([false, 0, '0', 'false'].includes(value)) return 'فعال';
    return '—';
  }
  return String(value);
}

export default function OnlineUsers() {
  const query = useSearchParams();
  const client = query.get('client');
  const user = query.get('user');
  const page = Number(query.get('page')) || 1;
  const kind = client ? 'plans' : user ? 'apps' : 'users';
  const users = route + '?page=' + page;
  const projects = users + '&user=' + encodeURIComponent(user || '');
  const arg = client ? { client } : user ? { user } : { page };
  const endpoint = '/api/sales/app-registration/' + kind + '?' + new URLSearchParams(arg);
  return <AdminLayout title="اطلاعات آنلاین مپ">
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <nav className="flex flex-wrap gap-3 items-center text-brand-700">
          <Link href={users}>کاربران مپ</Link>
          {user && <Link href={projects}>← پروژه‌های کاربر <bdi>{user}</bdi></Link>}
          {client && <span className="text-slate-700">← پلن‌های پروژه <bdi>{client}</bdi></span>}
        </nav>
        <Link href={client ? '/admin/projects' : '/admin/sales'} className="text-brand-700">
          {client ? 'مدیریت پروژه‌ها' : 'مشتریان پنل'}
        </Link>
      </div>
      <Results key={endpoint} endpoint={endpoint} kind={kind} page={page} users={users} projects={projects} />
    </div>
  </AdminLayout>;
}

function Results({ endpoint, kind, page, users, projects }) {
  const [version, reload] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    async function read() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store' });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok && result.success) setData(result.data);
        else setError(result.message || 'خطا در دریافت اطلاعات');
      } catch {
        if (!controller.signal.aborted) setError('ارتباط با سرور برقرار نشد.');
      }
    }
    read();
    return () => controller.abort();
  }, [endpoint, version]);
  const { columns, title } = views[kind];
  const text = normalizeDigits(search.trim()).toLowerCase();
  const rows = data?.items.filter(row => Object.values(row).some(value =>
    normalizeDigits(String(value ?? '')).toLowerCase().includes(text)));

  return <section className="bg-white rounded-2xl shadow-sm border border-line">
    <div className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <h2 className="font-semibold">{title} · فقط خواندنی</h2>
        <p className="text-xs text-slate-500 mt-2">دریافت مستقیم از مپ، بدون ذخیره در پرونده‌های پنل</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {data && <input type="search" value={search} onChange={e => setSearch(e.target.value)}
          aria-label="جست‌وجو در همین صفحه" placeholder="جست‌وجو در همین صفحه…" className="rounded-lg border border-line px-3 py-2 text-sm" />}
        <Button size="sm" disabled={!data && !error} onClick={() => reload(v => v + 1)}>{error ? 'تلاش مجدد' : 'به‌روزرسانی'}</Button>
      </div>
    </div>
    {error ? <p role="alert" className="p-5 text-sm text-red-700">{error}</p> :
      !data ? <p role="status" className="p-6 text-sm">در حال دریافت اطلاعات…</p> :
      !rows.length ? <p className="p-8 text-center text-sm text-slate-500">موردی پیدا نشد.</p> :
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm whitespace-nowrap">
          <thead className="bg-slate-50"><tr>{Object.values(columns).map(label => <th className="p-4" key={label}>{label}</th>)}
            {kind !== 'plans' && <th className="p-4">مشاهده</th>}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id} className="border-t border-line">
            {Object.keys(columns).map(k => <td key={k} className="p-4"><bdi>{display(k, row[k])}</bdi></td>)}
            {kind !== 'plans' && <td className="p-4"><Link className="text-brand-700 hover:underline"
              href={(kind === 'users' ? users + '&user=' : projects + '&client=') + encodeURIComponent(row.id)}>
              {kind === 'users' ? 'پروژه‌ها' : 'پلن‌ها'}
            </Link></td>}
          </tr>)}</tbody>
        </table>
      </div>}
    {kind === 'users' && <div className="p-4 flex justify-end items-center gap-4 text-sm">
      {page > 1 && <Link href={route + '?page=' + (page - 1)}>قبلی</Link>}
      صفحهٔ {page.toLocaleString('fa-IR')}
      {data?.more && <Link href={route + '?page=' + (page + 1)}>بعدی</Link>}
    </div>}
  </section>;
}
