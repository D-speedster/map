'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { canAccess } from '@/lib/access';
import { getTehranGregorianDateString } from '@/lib/jalali';
import CustomerPicker from '@/components/support/CustomerPicker';
import { api } from '@/components/support/shared';
import { formatCurrency, formatJalaliDate, parseAmount } from '@/lib/sales-utils';
import { AUDIENCES, audienceOf, discountFor, discountLabel, normalizeCode, prepareDiscount } from '@/lib/discounts';

const empty = { code: '', type: 'percent', amount: '', maxDiscount: '', expiry: '', customer: null };
const API = '/api/sales/discounts';
const EXAMPLE_PRICE = 10000000;
const AUDIENCE_HINTS = {
  personal: 'فقط برای مشتری انتخاب‌شده.',
  campaign: 'برای همه‌ی مشتریان.',
};

// دسترسی این صفحه «فروش» است، پس مشتری از API فروش جست‌وجو می‌شود نه پشتیبانی
const searchCustomers = async (q, signal) => {
  const json = await api('/api/sales?pageSize=8&search=' + encodeURIComponent(q), { signal });
  return json.data.customers;
};
const input = 'w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-plum-400';

// کدها قبلاً فقط در مرورگر بودند. یک بار به دیتابیس می‌روند و یک نسخه‌ی پشتیبان در مرورگر می‌ماند.
let moving = null;
function moveBrowserCodes(storageKey) {
  moving ??= (async () => {
    const raw = localStorage.getItem(storageKey);
    const items = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(items) || !items.length) return '';
    const { data } = await api(API + '/import', { method: 'POST', body: { items } });
    localStorage.setItem(storageKey + '.backup', raw);
    localStorage.removeItem(storageKey);
    return data.imported.toLocaleString('fa-IR') + ' کد از این مرورگر منتقل شد.' +
      (data.skipped.length ? ' تکراری یا نامعتبر: ' + data.skipped.join('، ') : '');
  })().finally(() => { moving = null; });
  return moving;
}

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
  const [audience, setAudience] = useState('campaign');
  const [form, setForm] = useState(empty);
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState(getTehranGregorianDateString);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const moved = writable ? await moveBrowserCodes(storageKey) : '';
        if (live && moved) setNotice(moved);
      } catch (err) {
        if (live) setError('کدهای قبلی این مرورگر منتقل نشدند و سر جایشان هستند: ' + err.message);
      }
      try {
        const json = await api(API);
        if (live) setItems(json.data.discounts);
      } catch (err) {
        if (live) setError(err.message);
      }
    })();
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [storageKey, writable]);

  /** تغییر روی سرور و بعد خواندن دوباره‌ی فهرست، تا تغییر همکاران هم دیده شود */
  async function run(url, options) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    let done = false;
    try {
      const json = await api(url, options);
      done = true;
      setNotice(json.message);
      setItems((await api(API)).data.discounts);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return done;
  }

  async function submit(e) {
    e.preventDefault();
    const body = { ...form, audience };
    const { error: invalid } = prepareDiscount(body);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (await run(API, { method: 'POST', body })) {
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

  function switchAudience(next) {
    if (next === audience) return;
    setAudience(next);
    setQuery('');
    setError('');
    setNotice('');
  }

  const own = (items || []).filter((item) => audienceOf(item) === audience);
  const text = query.trim();
  const visible = own.filter((item) => item.code.includes(normalizeCode(text)) || item.customer?.name.includes(text));
  const amount = parseAmount(form.amount);
  const maxDiscount = form.type === 'percent' ? parseAmount(form.maxDiscount) : null;
  const example = amount && (form.type === 'fixed' || amount <= 100)
    ? discountFor({ type: form.type, amount, maxDiscount }, EXAMPLE_PRICE) : null;
  const expiryLabel = (date) => date ? 'تا ' + formatJalaliDate(date) : 'بدون انقضا';
  const percent = form.type === 'percent';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="نوع کد تخفیف" className="flex w-full rounded-lg bg-slate-200/70 p-1 sm:w-80">
          {Object.entries(AUDIENCES).map(([key, label]) => (
            <button type="button" key={key} aria-pressed={audience === key} onClick={() => switchAudience(key)}
              className={'flex-1 rounded-md py-1.5 text-sm transition-colors ' + (audience === key ? 'bg-white shadow-sm text-brand-700 font-semibold' : 'text-slate-600')}>
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-600">{AUDIENCE_HINTS[audience]}</p>
      </div>
      {writable && <section className="report-card grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(250px,32%)]">
        <form onSubmit={submit} className="space-y-4">
          <h2>ایجاد کد {AUDIENCES[audience]}</h2>
          {audience === 'personal' && (
            <CustomerPicker value={form.customer} onChange={(customer) => update('customer', customer)} search={searchCustomers} />
          )}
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
                    className={'flex-1 rounded-md py-1 text-sm transition-colors ' + (form.type === type ? 'bg-white shadow-sm text-brand-700 font-semibold' : 'text-slate-600')}>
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
            {percent && <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              {audience === 'personal' ? 'سقف به تومان (اختیاری)' : 'سقف تخفیف (تومان)'}
              <input className={input} inputMode="numeric" value={form.maxDiscount} required={audience === 'campaign'}
                onChange={(e) => update('maxDiscount', e.target.value)} placeholder="مثلاً ۵۰۰۰۰۰" />
            </label>}
            <JalaliDateInput label="تاریخ انقضا (اختیاری)" name="expiry" value={form.expiry}
              onChange={(e) => update('expiry', e.target.value)} placeholder="بدون انقضا" />
          </div>
          <Button type="submit" disabled={!items || busy}>ایجاد کد</Button>
        </form>
        <div className="flex flex-col justify-center gap-3">
          <div className="rounded-2xl bg-plum-900 text-white text-center overflow-hidden">
            <div className="px-4 pt-5 pb-4">
              <p className="text-xs text-brand-100">پیش‌نمایش تخفیف</p>
              <p className="text-2xl font-semibold my-2 break-words">{discountLabel(form.type, parseAmount(form.amount))}</p>
              {!!maxDiscount && <p className="text-xs text-brand-100 mb-1">تا سقف {formatCurrency(maxDiscount)}</p>}
              <p className="text-xs text-brand-100">{expiryLabel(form.expiry)}</p>
            </div>
            <div className="relative border-t border-dashed border-white/40 py-4">
              <i className="absolute -left-2 -top-2 h-4 w-4 bg-white rounded-full" />
              <i className="absolute -right-2 -top-2 h-4 w-4 bg-white rounded-full" />
              <b dir="ltr" className="block px-4 tracking-widest break-all">{normalizeCode(form.code) || 'WELCOME20'}</b>
            </div>
          </div>
          {example != null && <p className="text-sm text-slate-700 leading-6">
            روی اشتراک {formatCurrency(EXAMPLE_PRICE)}: <b className="font-semibold">{formatCurrency(example)}</b> تخفیف
          </p>}
          <p className="text-xs text-slate-500 leading-6">کدها در پنل ذخیره می‌شوند و همکاران هم می‌بینند، ولی هنوز روی پرداخت‌ها اعمال نمی‌شوند.</p>
        </div>
      </section>}
      {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
      <section className="report-card">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2>کدهای {AUDIENCES[audience]} <span className="text-xs text-slate-500 mr-1">{items && own.length.toLocaleString('fa-IR')}</span></h2>
          <span role="status" className="text-sm text-brand-700">{notice}</span>
          <input type="search" className={input + ' sm:max-w-60'} placeholder={audience === 'personal' ? 'جست‌وجوی کد یا مشتری...' : 'جست‌وجوی کد...'} aria-label="جست‌وجو در کدها"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {items && !visible.length && <p className="py-10 text-center text-sm text-slate-500">
          {own.length ? 'کدی با این عبارت پیدا نشد.' : 'هنوز کد ' + AUDIENCES[audience] + ' ثبت نشده است.'}
        </p>}
        {!!visible.length && <div className="overflow-x-auto mt-4">
          <table className="w-full whitespace-nowrap text-right">
            <thead><tr>{['کد', ...(audience === 'personal' ? ['مشتری'] : []), 'تخفیف', 'سقف', 'اعتبار', 'وضعیت', 'عملیات'].map(label =>
              <th className="font-medium py-3 pl-5" key={label}>{label}</th>)}</tr></thead>
            <tbody>{visible.map((item) => {
              const expired = item.expiry && item.expiry < today;
              return <tr key={item.id} className="border-t border-slate-100">
                <td className="py-3 pl-5 font-semibold"><bdi dir="ltr">{item.code}</bdi></td>
                {audience === 'personal' && <td className="pl-5">{item.customer?.name || 'مشتری حذف شده'}</td>}
                <td className="pl-5">{discountLabel(item.type, item.amount)}</td>
                <td className="pl-5">{item.type === 'fixed' ? '—' : item.maxDiscount ? formatCurrency(item.maxDiscount) : 'بدون سقف'}</td>
                <td className="pl-5">{expiryLabel(item.expiry)}</td>
                <td className="pl-5"><Badge variant={expired ? 'warning' : item.active ? 'success' : 'default'}>
                  {expired ? 'منقضی' : item.active ? 'فعال' : 'غیرفعال'}
                </Badge></td>
                <td className="flex gap-1 py-3">
                  <Button size="sm" variant="secondary" onClick={() => copy(item.code)}>کپی</Button>
                  {writable && !expired && <Button size="sm" variant="ghost" disabled={busy} onClick={() =>
                    run(API + '/' + item.id, { method: 'PATCH', body: { active: !item.active } })
                  }>{item.active ? 'غیرفعال کردن' : 'فعال کردن'}</Button>}
                  {writable && <Button size="sm" variant="danger-subtle" disabled={busy} onClick={() => {
                    if (window.confirm('کد ' + item.code + ' برای همه حذف شود؟')) {
                      run(API + '/' + item.id, { method: 'DELETE' });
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
