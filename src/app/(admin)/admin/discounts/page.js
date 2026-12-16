'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { canAccess } from '@/lib/access';
import { getTehranGregorianDateString } from '@/lib/jalali';
import { formatJalaliDate, parseAmount } from '@/lib/sales-utils';
import { discountLabel, normalizeCode, prepareDiscount } from '@/lib/discounts';

const empty = { code: '', type: 'percent', amount: '', expiry: '' };
const input = 'w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200';

export default function DiscountsPage() {
  const { data: session } = useSession();
  const user = session?.user;
  return (
    <AdminLayout title="کد تخفیف">
      {canAccess(user, 'sales') ? (
        <Discounts key={user.id} storageKey={'map.discounts.v1.' + user.id} writable={canAccess(user, 'sales', 'write')} />
      ) : <p className="text-sm">به این بخش دسترسی ندارید.</p>}
    </AdminLayout>
  );
}

function Discounts({ storageKey, writable }) {
  const [form, setForm] = useState(empty);
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [today, setToday] = useState(getTehranGregorianDateString);

  useEffect(() => {
    function refresh() {
      setToday(getTehranGregorianDateString());
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
        if (!Array.isArray(saved) || saved.some((item) => typeof item?.code !== 'string')) throw new Error();
        setItems(saved);
      } catch {
        setItems(null);
        setError('فهرست کدها از حافظه مرورگر خوانده نشد.');
      }
    }
    refresh();
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    window.addEventListener('storage', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', refresh);
    };
  }, [storageKey]);

  function save(next, message) {
    if (!writable || !items) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setItems(next);
      setError('');
      setNotice(message);
      return true;
    } catch {
      setError('ذخیره انجام نشد. دسترسی به حافظه مرورگر را بررسی کنید.');
      return false;
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!items) return;
    const result = prepareDiscount(form, items);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (save([result.item, ...items], 'کد ' + result.item.code + ' ذخیره شد.')) {
      setQuery('');
      setForm(empty);
    }
  }

  function update(field, value) {
    setError('');
    setNotice('');
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function copy(code) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice('کد ' + code + ' کپی شد.');
    } catch {
      setNotice('کد را انتخاب و دستی کپی کنید.');
    }
  }

  const visible = (items || []).filter((item) => item.code.includes(normalizeCode(query)));
  const expiryLabel = (date) => date ? 'تا ' + formatJalaliDate(date) : 'بدون انقضا';
  const percent = form.type === 'percent';

  return (
    <div className="space-y-5">
      {writable && <section className="report-card grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(250px,32%)]">
        <form onSubmit={submit} className="space-y-4">
          <h2>ایجاد کد تخفیف</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              کد تخفیف
              <input dir="ltr" className={input + ' uppercase tracking-wider'} value={form.code}
                onChange={(e) => update('code', e.target.value)} placeholder="WELCOME20" maxLength={32} required />
            </label>
            <fieldset>
              <legend className="text-sm font-medium text-slate-700 mb-1.5">نوع تخفیف</legend>
              <div className="flex rounded-lg bg-slate-100 p-1">
                {[['percent', 'درصدی'], ['fixed', 'مبلغ ثابت']].map(([type, label]) => (
                  <button type="button" key={type} aria-pressed={form.type === type}
                    onClick={() => {
                      if (form.type !== type) {
                        update('type', type);
                        update('amount', '');
                      }
                    }}
                    className={'flex-1 rounded-md py-1 text-sm transition-colors ' + (form.type === type ? 'bg-white shadow-sm text-blue-700 font-semibold' : 'text-slate-600')}>
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              {percent ? 'درصد تخفیف' : 'مبلغ تخفیف (تومان)'}
              <input className={input} inputMode="numeric" value={form.amount}
                onChange={(e) => update('amount', e.target.value)} placeholder={percent ? '۱ تا ۱۰۰' : 'مثلاً ۵۰۰۰۰'} required />
            </label>
            <JalaliDateInput label="تاریخ انقضا (اختیاری)" name="expiry" value={form.expiry}
              onChange={(e) => update('expiry', e.target.value)} placeholder="بدون انقضا" />
          </div>
          <Button type="submit" disabled={!items}>ایجاد کد</Button>
        </form>
        <div className="flex flex-col justify-center gap-3">
          <div className="rounded-2xl bg-gradient-to-bl from-[#4361ef] to-[#263990] text-white text-center overflow-hidden">
            <div className="px-4 pt-5 pb-4">
              <p className="text-xs text-blue-100">پیش‌نمایش تخفیف</p>
              <p className="text-2xl font-bold my-2 break-words">{discountLabel(form.type, parseAmount(form.amount))}</p>
              <p className="text-xs text-blue-100">{expiryLabel(form.expiry)}</p>
            </div>
            <div className="relative border-t border-dashed border-white/40 py-4">
              <i className="absolute -left-2 -top-2 h-4 w-4 bg-white rounded-full" />
              <i className="absolute -right-2 -top-2 h-4 w-4 bg-white rounded-full" />
              <b dir="ltr" className="block px-4 tracking-widest break-all">{normalizeCode(form.code) || 'WELCOME20'}</b>
            </div>
          </div>
          <p className="text-xs text-slate-500 leading-6">کدها فقط در این مرورگر ذخیره می‌شوند و هنوز روی پرداخت‌ها اعمال نمی‌شوند.</p>
        </div>
      </section>}
      {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
      <section className="report-card">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2>کدهای تخفیف <span className="text-xs text-slate-500 mr-1">{items?.length.toLocaleString('fa-IR')}</span></h2>
          <span role="status" className="text-sm text-blue-700">{notice}</span>
          <input type="search" className={input + ' sm:max-w-60'} placeholder="جست‌وجوی کد..." aria-label="جست‌وجوی کد"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {items && !visible.length && <p className="py-10 text-center text-sm text-slate-500">
          {items.length ? 'کدی با این عبارت پیدا نشد.' : 'هنوز کدی در این مرورگر ذخیره نشده است.'}
        </p>}
        {!!visible.length && <div className="overflow-x-auto mt-4">
          <table className="w-full whitespace-nowrap text-right">
            <thead><tr>{['کد', 'تخفیف', 'اعتبار', 'وضعیت', 'عملیات'].map(label =>
              <th className="font-medium py-3 pl-5" key={label}>{label}</th>)}</tr></thead>
            <tbody>{visible.map((item) => {
              const expired = item.expiry && item.expiry < today;
              return <tr key={item.code} className="border-t border-slate-100">
                <td className="py-3 pl-5 font-semibold"><bdi dir="ltr">{item.code}</bdi></td>
                <td className="pl-5">{discountLabel(item.type, item.amount)}</td>
                <td className="pl-5">{expiryLabel(item.expiry)}</td>
                <td className="pl-5"><Badge variant={expired ? 'warning' : item.active ? 'success' : 'default'}>
                  {expired ? 'منقضی' : item.active ? 'فعال' : 'غیرفعال'}
                </Badge></td>
                <td className="flex gap-1 py-3">
                  <Button size="sm" variant="secondary" onClick={() => copy(item.code)}>کپی</Button>
                  {writable && !expired && <Button size="sm" variant="ghost" onClick={() =>
                    save(items.map(row => row.code === item.code ? { ...row, active: !row.active } : row), 'وضعیت کد تغییر کرد.')
                  }>{item.active ? 'غیرفعال کردن' : 'فعال کردن'}</Button>}
                  {writable && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => {
                    if (window.confirm('کد ' + item.code + ' از این مرورگر حذف شود؟')) {
                      save(items.filter(row => row.code !== item.code), 'کد حذف شد.');
                    }
                  }}>حذف</Button>}
                </td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
      </section>
    </div>
  );
}
