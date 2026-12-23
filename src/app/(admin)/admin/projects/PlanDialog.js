'use client';

import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { formatJalaliDate } from '@/lib/sales-utils';
import { PLAN_DURATIONS, applyPlanChange, plans, upgradeOptions } from './model';

const fa = (n) => Number(n).toLocaleString('fa-IR');
const field = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-400';

/**
 * تمدید (همان پلن) یا ارتقاء (پلن بالاتر) طرح، فوری یا به‌صورت رزرو بعد از پایان طرح فعلی.
 */
export default function PlanDialog({ kind, project, today, onSubmit, onClose }) {
  const ref = useRef(null);
  const active = project.expiry >= today;
  const options = kind === 'upgrade' ? upgradeOptions(project) : [project.plan];
  const [plan, setPlan] = useState(options[0]);
  const [days, setDays] = useState(kind === 'upgrade' ? 30 : 365);
  const [timing, setTiming] = useState(active && kind === 'renew' ? 'reserve' : 'now');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  let preview = null;
  try {
    preview = applyPlanChange(project, { plan, days, timing }, today);
  } catch {
    preview = null;
  }
  const result = preview && (timing === 'reserve' ? preview.reserved : { plan: preview.plan, start: today, expiry: preview.expiry });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit({ plan, days, timing });
    } catch (err) {
      setError(err.message || 'ثبت انجام نشد.');
      setBusy(false);
    }
  }

  const title = kind === 'upgrade' ? 'ارتقاء طرح' : 'تمدید طرح';

  return (
    <dialog
      ref={ref}
      dir="rtl"
      aria-labelledby="plan-dialog-title"
      onCancel={onClose}
      className="m-auto w-[calc(100%_-_1.5rem)] max-w-lg rounded-2xl p-5 text-slate-800 shadow-xl backdrop:bg-slate-950/40 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 id="plan-dialog-title" className="font-semibold">
          {title} · <bdi>{project.name}</bdi>
        </h2>
        <button type="button" onClick={onClose} aria-label="بستن" className="rounded-lg px-2 text-xl hover:bg-slate-100">
          ×
        </button>
      </div>

      {!options.length ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">پروژه روی بالاترین پلن ({project.plan}) است و پلن بالاتری برای ارتقاء وجود ندارد.</p>
          <Button variant="secondary" onClick={onClose}>
            بستن
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4 text-sm">
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">
            طرح فعلی: <strong>{project.plan}</strong> ({fa(plans[project.plan])} درخواست در روز)،{' '}
            {active ? <>اعتبار تا {formatJalaliDate(project.expiry)}</> : <>منقضی از {formatJalaliDate(project.expiry)}</>}
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              پلن
              <select className={field} value={plan} onChange={(e) => setPlan(e.target.value)} disabled={kind === 'renew'}>
                {options.map((name) => (
                  <option key={name} value={name}>
                    {name} · {fa(plans[name])} درخواست در روز
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              مدت
              <select className={field} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {PLAN_DURATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d === 365 ? 'یک سال' : `${fa(d)} روز`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset>
            <legend className="mb-2">زمان شروع</legend>
            <div className="grid gap-2">
              {[
                ['reserve', 'بعد از پایان طرح فعلی (رزرو)', active ? `از ${formatJalaliDate(applyPlanChange(project, { plan, days, timing: 'reserve' }, today).reserved.start)}` : 'طرح فعالی نیست'],
                ['now', 'از امروز', active ? 'طرح فعلی همین حالا جایگزین می‌شود' : 'پروژه از امروز دوباره فعال می‌شود'],
              ].map(([value, label, hint]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                    timing === value ? 'border-brand-600 bg-brand-50' : 'border-slate-200'
                  } ${value === 'reserve' && !active ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <input
                    type="radio"
                    name="timing"
                    value={value}
                    checked={timing === value}
                    disabled={value === 'reserve' && !active}
                    onChange={() => setTiming(value)}
                    className="mt-1 accent-brand-600"
                  />
                  <span>
                    <span className="block font-medium">{label}</span>
                    <span className="block text-xs text-slate-600">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {timing === 'reserve' && project.reserved && (
            <p role="note" className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-800">
              این پروژه همین حالا طرح رزرو «{project.reserved.plan}» دارد. با ثبت، طرح رزرو قبلی جایگزین می‌شود.
            </p>
          )}

          {result && (
            <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs leading-6 text-slate-800" aria-live="polite">
              نتیجه: طرح <strong>{result.plan}</strong> از {formatJalaliDate(result.start)} تا {formatJalaliDate(result.expiry)}
              {timing === 'reserve' ? ' به‌صورت رزرو' : ''}.
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="submit" loading={busy}>
              {kind === 'upgrade' ? 'ثبت ارتقاء' : 'ثبت تمدید'}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              انصراف
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
