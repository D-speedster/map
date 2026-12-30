'use client';

import { useId, useMemo, useState } from 'react';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { formatJalaliDate } from '@/lib/sales-utils';
import { dayOffset } from './model';

const fa = (n) => Math.round(n).toLocaleString('fa-IR');
const pct = (n) => `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(n)}٪`;
const PRESETS = [
  [7, '۷ روز'],
  [30, '۳۰ روز'],
  [90, '۹۰ روز'],
];

function Card({ title, children, action, className = '' }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`rounded-2xl border border-line bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="text-sm font-semibold text-slate-800">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function DailyChart({ series, quota }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const max = Math.max(quota, ...series.map((r) => r.value), 1);
  const ticks = [max, max / 2, 0];
  const quotaTop = 100 - (quota / max) * 100;
  const peak = series.reduce((a, b) => (b.value > (a?.value ?? -1) ? b : a), null);
  const avg = series.length ? series.reduce((s, r) => s + r.value, 0) / series.length : 0;
  const summary = series.length
    ? `${fa(series.length)} روز، میانگین ${fa(avg)} درخواست در روز، بیشترین ${fa(peak.value)} در ${formatJalaliDate(peak.date)}`
    : 'داده‌ای در این بازه نیست';
  const labelEvery = Math.max(1, Math.ceil(series.length / 6));

  if (!series.length) return <p className="py-16 text-center text-sm text-slate-500">داده‌ای در این بازه نیست.</p>;

  return (
    <>
      <div className="mb-2 flex justify-end">
        <button type="button" className="py-1.5 text-xs text-brand-700 hover:underline" aria-pressed={table} onClick={() => setTable(!table)}>
          {table ? 'نمایش نمودار' : 'نمایش جدول'}
        </button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-slate-100">
          <table className="w-full text-xs">
            <caption className="sr-only">مصرف روزانه</caption>
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2 text-right font-medium">تاریخ</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">درخواست</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">از سقف روزانه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {series.map((r) => (
                <tr key={r.date}>
                  <td className="px-3 py-1.5">{formatJalaliDate(r.date)}</td>
                  <td className="px-3 py-1.5">{fa(r.value)}</td>
                  <td className="px-3 py-1.5">{quota ? pct((r.value / quota) * 100) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2" dir="ltr">
          <div className="flex h-52 flex-col justify-between pb-6 text-xs text-slate-500" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} className="-translate-y-1/2 leading-none">
                {fa(t)}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div role="img" aria-label={`نمودار مصرف روزانه: ${summary}`} className="relative border-b border-slate-200" style={{ height: '11.5rem' }}>
              {[0, 50].map((t) => (
                <div key={t} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-slate-100" style={{ top: `${t}%` }} />
              ))}
              <div aria-hidden="true" className="absolute inset-x-0 z-10 border-t border-dashed border-orange-400" style={{ top: `${quotaTop}%` }}>
                <span className="absolute -top-4 right-0 bg-white px-1 text-xs text-orange-700" dir="rtl">
                  سقف پلن
                </span>
              </div>
              <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setHover(null)}>
                {series.map((r, i) => (
                  <div
                    key={r.date}
                    className="relative flex h-full min-w-0 flex-1 items-end"
                    onMouseEnter={() => setHover(i)}
                  >
                    <div
                      className="w-full rounded-t-[4px] bg-brand-600 transition-opacity"
                      style={{
                        height: `${(r.value / max) * 100}%`,
                        minHeight: r.value ? 2 : 0,
                        opacity: hover === null || hover === i ? 1 : 0.45,
                      }}
                    />
                  </div>
                ))}
              </div>
              {hover !== null && (
                <div
                  className="pointer-events-none absolute z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow"
                  style={{ left: `${((hover + 0.5) / series.length) * 100}%`, top: 0 }}
                  dir="rtl"
                >
                  <span className="block text-slate-300">{formatJalaliDate(series[hover].date)}</span>
                  {fa(series[hover].value)} درخواست · {pct((series[hover].value / quota) * 100)} سقف
                </div>
              )}
            </div>
            <div className="relative mt-1 h-5 text-xs text-slate-500" aria-hidden="true">
              {series.map((r, i) =>
                i % labelEvery === 0 || i === series.length - 1 ? (
                  <span key={r.date} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / series.length) * 100}%` }}>
                    {formatJalaliDate(r.date).slice(5)}
                  </span>
                ) : null
              )}
            </div>
          </div>
        </div>
      )}
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-3 text-xs">
        <div>
          <dt className="text-slate-600">جمع بازه</dt>
          <dd className="mt-1 font-semibold text-slate-900">{fa(series.reduce((s, r) => s + r.value, 0))}</dd>
        </div>
        <div>
          <dt className="text-slate-600">میانگین روزانه</dt>
          <dd className="mt-1 font-semibold text-slate-900">{fa(avg)}</dd>
        </div>
        <div>
          <dt className="text-slate-600">پرمصرف‌ترین روز</dt>
          <dd className="mt-1 font-semibold text-slate-900">
            {fa(peak.value)} <span className="font-normal text-slate-600">· {formatJalaliDate(peak.date)}</span>
          </dd>
        </div>
      </dl>
    </>
  );
}

/** سهم هر سرویس از درخواست‌های بازه (میله‌ی افقی، مرتب نزولی). */
function ServiceBreakdown({ services, total }) {
  if (!total) return <p className="py-10 text-center text-sm text-slate-500">در این بازه درخواستی ثبت نشده است.</p>;
  const max = services[0]?.value || 1;
  return (
    <ul className="space-y-3">
      {services.map((s) => (
        <li key={s.name}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-slate-800">{s.name}</span>
            <span className="text-slate-600">
              {fa(s.value)} · {pct((s.value / total) * 100)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${(s.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function UsageReports({ project, today }) {
  const [range, setRange] = useState({ from: dayOffset(today, -6), to: today });
  const invalid = !range.from || !range.to || range.from > range.to || range.to > today;
  const daily = project.usage?.daily ?? [];
  const used = daily.find(row => row.date === today)?.value ?? null;
  const ratio = used != null && project.quota ? Math.min(100, used / project.quota * 100) : null;
  const series = invalid ? [] : daily.filter(row => row.date >= range.from && row.date <= range.to);
  const total = series.reduce((sum, row) => sum + row.value, 0);
  const byService = new Map();
  for (const row of series) {
    for (const s of row.services || []) byService.set(s.name, (byService.get(s.name) || 0) + s.value);
  }
  const services = Array.from(byService, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const empty = <div className="min-h-28 grid place-content-center gap-2 text-center text-sm text-slate-500">
    {invalid ? 'بازه را اصلاح کنید.' : <>
      <p>آمار این بازه در دسترس نیست.</p>
      <p className="text-xs">{formatJalaliDate(range.from)} تا {formatJalaliDate(range.to)}</p>
    </>}
  </div>;

  const preset = useMemo(
    () => PRESETS.find(([d]) => range.to === today && range.from === dayOffset(today, -(d - 1)))?.[0] || null,
    [range, today]
  );

  return (
    <section aria-labelledby="reports-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="reports-title" className="text-base font-semibold text-slate-900">
          گزارش‌ها
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="بازه‌ی آماده">
            {PRESETS.map(([d, label]) => (
              <button
                key={d}
                type="button"
                aria-pressed={preset === d}
                onClick={() => setRange({ from: dayOffset(today, -(d - 1)), to: today })}
                className={`rounded-md px-3 py-1.5 text-xs ${preset === d ? 'bg-brand-600 text-white' : 'text-slate-700 hover:bg-slate-50'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="w-40">
            <JalaliDateInput label="از تاریخ" name="from" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
          </div>
          <div className="w-40">
            <JalaliDateInput label="تا تاریخ" name="to" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
          </div>
        </div>
      </div>
      {invalid && (
        <p role="alert" className="text-xs text-red-600">
          بازه را به ترتیب و حداکثر تا امروز انتخاب کنید.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="درخواست‌های امروز">
          <div className="flex items-center gap-6 flex-wrap">
            <div className="w-28 h-28 rounded-full grid place-items-center bg-slate-100"
              style={ratio == null ? undefined : { background: 'conic-gradient(var(--brand-600, #5064ee) ' + ratio + '%, #edf0f5 0)' }}>
              <span className="grid place-items-center h-24 w-24 rounded-full bg-white text-lg font-semibold">
                {ratio == null ? '—' : pct(ratio)}
              </span>
            </div>
            <dl className="flex-1 space-y-3 text-sm">
              {[['سقف روزانه', project.quota], ['مصرف‌شده', used], ['باقی‌مانده', ratio == null ? null : Math.max(project.quota - used, 0)]]
                .map(([label, value]) => <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{label}</dt><dd>{value == null ? '—' : fa(value)}</dd>
                </div>)}
            </dl>
          </div>
          {used == null && <p className="mt-4 text-xs text-slate-500">آمار مصرف امروز در دسترس نیست.</p>}
        </Card>
        <Card title="روند روزانهٔ درخواست‌ها">
          {series.length ? <DailyChart series={series} quota={project.quota} /> : empty}
        </Card>
        <Card title="درخواست‌های بازه‌ای">
          {series.length ? <p className="text-2xl font-semibold">{fa(total)} درخواست</p> : empty}
        </Card>
        <Card title="نوع سرویس‌ها">
          {services.length ? <ServiceBreakdown services={services} total={services.reduce((n, s) => n + s.value, 0)} /> : empty}
        </Card>
      </div>
    </section>
  );
}
