'use client';

import { useState } from 'react';
import { axisTicks } from '@/lib/dashboard';

const fa = (n) => n.toLocaleString('fa-IR');
const SERIES = [
  ['customers', 'مشتری', 'bg-brand-500'],
  ['subscriptions', 'اشتراک', 'bg-[var(--chart-secondary)]'],
];

/** دو ستون کنار هم برای هر بازه؛ مشتری و اشتراک دو چیز جدا هستند و جمعشان معنایی ندارد. */
export default function ActivityChart({ bars }) {
  const [active, setActive] = useState(null);
  const peak = Math.max(...bars.flatMap((b) => [b.customers, b.subscriptions]));
  const ticks = axisTicks(peak);
  const top = ticks.at(-1);
  // برچسب‌ها از آخر شمرده می‌شوند تا آخرین روز همیشه دیده شود
  const every = bars.length <= 7 ? 1 : Math.ceil(bars.length / 6);
  const center = (i) => ((i + 0.5) / bars.length) * 100;

  const onKeyDown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') setActive(null);
    if (!step) return;
    event.preventDefault();
    setActive((i) => (i === null ? bars.length - 1 : Math.min(bars.length - 1, Math.max(0, i + step))));
  };

  return (
    <section className="report-card col-span-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>مشتریان و اشتراک‌های ثبت‌شده</h2>
        <div className="flex gap-4 text-xs text-slate-600">
          {SERIES.map(([key, label, color]) => (
            <span key={key} className="flex items-center gap-1.5"><i className={'h-2.5 w-2.5 rounded-sm ' + color} />{label}</span>
          ))}
        </div>
      </div>

      {peak === 0 ? (
        <p className="py-20 text-center text-sm text-slate-500">در این بازه ثبت جدیدی وجود ندارد</p>
      ) : (
        <>
          <div className="mt-12 flex gap-2" dir="ltr">
            <div className="relative h-48 w-6 shrink-0 text-xs text-slate-500" aria-hidden="true">
              {ticks.map((t) => (
                <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(t / top) * 100}%` }}>{fa(t)}</span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className="relative h-48 rounded-sm"
                tabIndex={0}
                role="img"
                aria-label="نمودار مشتریان و اشتراک‌های ثبت‌شده؛ عددها در جدول بعدی آمده‌اند"
                onKeyDown={onKeyDown}
                onBlur={() => setActive(null)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
              >
                {ticks.map((t) => (
                  <div key={t} className={'absolute inset-x-0 border-t ' + (t ? 'border-slate-100' : 'border-slate-300')} style={{ bottom: `${(t / top) * 100}%` }} />
                ))}
                <div className="absolute inset-0 flex">
                  {bars.map((b, i) => (
                    <div
                      key={b.label}
                      className={'flex h-full min-w-0 flex-1 items-end justify-center gap-px sm:gap-0.5 ' + (active === i ? 'bg-slate-500/10' : '')}
                      onPointerEnter={() => setActive(i)}
                      onClick={() => setActive(i)}
                    >
                      {SERIES.map(([key, , color]) => (
                        <div key={key} className={'w-[38%] max-w-6 rounded-t ' + color} style={{ height: `${(b[key] / top) * 100}%` }} />
                      ))}
                    </div>
                  ))}
                </div>
                {active !== null && (
                  <div
                    dir="rtl"
                    className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm"
                    // جابه‌جایی متناسب با جای ستون، تا کادر در دو لبه بیرون نزند
                    style={{ left: `${center(active)}%`, transform: `translateX(-${center(active)}%)` }}
                  >
                    <span className="font-semibold text-slate-900">{bars[active].label}</span>
                    {SERIES.map(([key, label, color]) => (
                      <span key={key} className="ms-3 inline-flex items-center gap-1.5"><i className={'h-2 w-2 rounded-sm ' + color} />{fa(bars[active][key])} {label}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative mt-2 h-5 text-xs text-slate-500" aria-hidden="true">
                {bars.map((b, i) => (bars.length - 1 - i) % every === 0 && (
                  <span key={b.label} dir="rtl" className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${center(i)}%` }}>{b.label}</span>
                ))}
              </div>
            </div>
          </div>
          <table className="sr-only">
            <caption>مشتریان و اشتراک‌های ثبت‌شده</caption>
            <thead><tr><th scope="col">بازه</th>{SERIES.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {bars.map((b) => (
                <tr key={b.label}><th scope="row">{b.label}</th>{SERIES.map(([key]) => <td key={key}>{fa(b[key])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
