'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import ApiTokenInput from '@/components/ui/ApiTokenInput';
import { OUTCOME_META, SLOW_MS } from '@/lib/service-status';
import { timeAgo, formatDateTime } from '@/lib/tickets';

const AUTO_KEY = 'service-status:auto';
const AUTO_INTERVAL_MS = 5 * 60 * 1000;
const REFRESH_MS = 60 * 1000;

const fa = (n) => new Intl.NumberFormat('fa-IR').format(n);
const pct = (v) => (v == null ? '—' : `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(v)}٪`);
const ms = (v) => (v == null ? '—' : `${fa(v)} ms`);

const TONES = {
  green: { dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200', bar: 'bg-emerald-500' },
  amber: { dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-800 ring-amber-200', bar: 'bg-amber-400' },
  red: { dot: 'bg-red-500', pill: 'bg-red-50 text-red-800 ring-red-200', bar: 'bg-red-500' },
  slate: { dot: 'bg-slate-400', pill: 'bg-slate-100 text-slate-700 ring-slate-200', bar: 'bg-slate-300' },
};

const OVERALL = {
  operational: { title: 'همه‌ی سرویس‌ها فعال‌اند', tone: 'green', icon: 'M5 12l4 4L19 6' },
  degraded: { title: 'برخی سرویس‌ها کند یا محدود هستند', tone: 'amber', icon: 'M12 8v5m0 3h.01' },
  partial: { title: 'اختلال در بخشی از سرویس‌ها', tone: 'red', icon: 'M12 8v5m0 3h.01' },
  outage: { title: 'سرویس‌ها پاسخ نمی‌دهند', tone: 'red', icon: 'M6 6l12 12M18 6L6 18' },
  auth: { title: 'توکن بررسی نامعتبر است', tone: 'slate', icon: 'M12 8v5m0 3h.01' },
  unknown: { title: 'هنوز بررسی‌ای انجام نشده است', tone: 'slate', icon: 'M12 8v5m0 3h.01' },
};

async function api(url, options) {
  const res = await fetch(url, { cache: 'no-store', ...options });
  const json = await res.json().catch(() => ({ success: false, message: 'پاسخ نامعتبر از سرور' }));
  if (!json.success) throw Object.assign(new Error(json.message || 'خطا'), { details: json.errors || [] });
  return json;
}

function OutcomePill({ outcome }) {
  const meta = OUTCOME_META[outcome || 'unknown'];
  const tone = TONES[meta.tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone.pill}`}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tone.dot}`} />
      {meta.label}
    </span>
  );
}

function HistoryBars({ history }) {
  const counts = history.reduce((acc, c) => ({ ...acc, [c.outcome]: (acc[c.outcome] || 0) + 1 }), {});
  const summary = history.length
    ? `${fa(history.length)} بررسی اخیر: ` +
      Object.entries(counts)
        .map(([o, n]) => `${fa(n)} ${OUTCOME_META[o]?.label || o}`)
        .join('، ')
    : 'بدون سابقه';
  return (
    <div role="img" aria-label={summary} className="flex h-7 items-end gap-[2px]" dir="ltr">
      {Array.from({ length: 40 - history.length }).map((_, i) => (
        <span key={`e${i}`} className="h-2 w-1.5 rounded-sm bg-slate-100" />
      ))}
      {history.map((c, i) => (
        <span
          key={i}
          title={`${formatDateTime(c.checkedAt)} — ${OUTCOME_META[c.outcome]?.label}${c.durationMs != null ? ` — ${c.durationMs}ms` : ''}`}
          className={`w-1.5 rounded-sm ${TONES[OUTCOME_META[c.outcome]?.tone || 'slate'].bar} ${
            c.outcome === 'up' ? 'h-4' : c.outcome === 'slow' ? 'h-5' : 'h-7'
          }`}
        />
      ))}
    </div>
  );
}

function LatencyText({ value }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  return <span className={value > SLOW_MS ? 'font-semibold text-amber-700' : 'text-slate-800'}>{ms(value)}</span>;
}

function TokenSettings({ config, onSaved, running }) {
  const { data: session } = useSession();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  if (session?.user?.role !== 'Administrator') return null;

  function close() {
    setEditing(false);
    setDraft('');
  }

  async function update(remove) {
    if (remove && !window.confirm(config.hasFallback
      ? 'توکن پنل حذف شود و بررسی‌ها با توکن تنظیمات سرور ادامه پیدا کنند؟'
      : 'توکن پنل حذف شود؟ بررسی خودکار تا ثبت توکن جدید متوقف می‌شود.')) return;
    setBusy(true);
    setFeedback('');
    try {
      const result = await api('/api/service-status/token', remove ? { method: 'DELETE' } : {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: draft.trim() }),
      });
      close();
      await onSaved();
      setFeedback(result.message);
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="rounded-2xl border border-line bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold">توکن پایش سرویس‌ها</h2>
        <p className="mt-1 text-xs leading-6 text-slate-600">
          {config.unreadable ? 'توکن ذخیره‌شده قابل خواندن نیست. دوباره ثبتش کنید.' :
            config.panelToken ? 'ثبت‌شده در پنل · ' + formatDateTime(config.updatedAt) :
            config.hasFallback ? 'بررسی‌ها با توکن تنظیمات سرور انجام می‌شوند.' : 'توکن دائمی ثبت نشده است.'}
        </p>
      </div>
      {!editing && <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={busy || running}
          onClick={() => { setEditing(true); setFeedback(''); }}>
          {config.serverToken || config.panelToken ? 'تغییر توکن' : 'ثبت توکن'}
        </Button>
        {config.panelToken && <button className="px-2 text-xs text-red-700" disabled={busy || running}
          onClick={() => update(true)}>حذف توکن پنل</button>}
      </div>}
    </div>
    {editing && <>
      <div className="mt-3 flex flex-wrap gap-2">
        <ApiTokenInput id="status-token-setting" aria-label="توکن جدید پایش" value={draft}
          onChange={e => setDraft(e.target.value)} disabled={busy} maxLength={8192}
          className="min-w-0 flex-auto rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <Button size="sm" loading={busy} disabled={!draft.trim() || running || busy}
          onClick={() => update(false)}>ذخیره توکن</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={close}>انصراف</Button>
      </div>
      <p className="mt-2 text-xs leading-6 text-slate-600">
        فقط مقدار توکن را وارد کنید. از بررسی بعدی برای همهٔ کاربران استفاده می‌شود و بعد از ذخیره قابل نمایش نیست.
      </p>
    </>}
    {feedback && <p role="status" className="mt-2 text-sm">{feedback}</p>}
  </section>;
}

export default function ServiceStatusPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [token, setToken] = useState('');
  const [auto, setAuto] = useState(false);
  const runningRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const json = await api('/api/service-status');
      setData(json.data);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const run = useCallback(
    async ({ isAuto = false } = {}) => {
      if (runningRef.current) return;
      runningRef.current = true;
      setRunning(true);
      if (!isAuto) setNotice('در حال بررسی سرویس‌ها…');
      try {
        const json = await api('/api/service-status/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: isAuto ? undefined : token || undefined, auto: isAuto }),
        });
        setData(json.data);
        setError(null);
        if (!isAuto) setNotice(json.message);
      } catch (err) {
        if (!isAuto) {
          setError(err);
          setNotice('');
        }
      } finally {
        runningRef.current = false;
        setRunning(false);
      }
    },
    [token]
  );

  useEffect(() => {
    load();
    setAuto(window.localStorage.getItem(AUTO_KEY) === '1');
  }, [load]);

  // تازه‌سازی نمایش هر دقیقه
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  // بررسی خودکار هر ۵ دقیقه تا وقتی صفحه باز است (فقط با توکن سمت سرور)
  const canAuto = !!data?.config?.serverToken && !!data?.config?.baseUrl;
  useEffect(() => {
    if (!auto || !canAuto) return undefined;
    run({ isAuto: true });
    const t = setInterval(() => document.visibilityState === 'visible' && run({ isAuto: true }), AUTO_INTERVAL_MS);
    return () => clearInterval(t);
  }, [auto, canAuto, run]);

  const toggleAuto = (value) => {
    setAuto(value);
    window.localStorage.setItem(AUTO_KEY, value ? '1' : '0');
  };

  const groups = useMemo(() => {
    const map = new Map();
    for (const s of data?.services || []) {
      if (!map.has(s.category)) map.set(s.category, []);
      map.get(s.category).push(s);
    }
    return [...map.entries()];
  }, [data]);

  const tally = useMemo(() => {
    const t = { up: 0, slow: 0, problem: 0, other: 0 };
    for (const s of data?.services || []) {
      const o = s.latest?.outcome;
      if (o === 'up') t.up += 1;
      else if (o === 'slow') t.slow += 1;
      else if (o === 'down' || o === 'error') t.problem += 1;
      else t.other += 1;
    }
    return t;
  }, [data]);

  const overall = OVERALL[data?.overall || 'unknown'];
  const tone = TONES[overall.tone];
  const config = data?.config;
  const needsToken = config && !config.serverToken;
  const canRun = config?.baseUrl && (config.serverToken || token.trim());

  return (
    <AdminLayout title="وضعیت سرویس‌ها">
      <p className="sr-only" role="status" aria-live="polite">
        {notice}
      </p>

      {loading ? (
        <p className="py-16 text-center text-sm text-slate-500">در حال بارگذاری…</p>
      ) : (
        <div className="space-y-5">
          {/* وضعیت کلی */}
          <section aria-labelledby="overall-title" className="rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center gap-4">
              <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white ${tone.dot}`}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={overall.icon} />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="overall-title" className="text-lg font-semibold text-slate-900">
                  {overall.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {data?.lastRunAt ? (
                    <>
                      آخرین بررسی <time dateTime={data.lastRunAt} title={formatDateTime(data.lastRunAt)}>{timeAgo(data.lastRunAt)}</time>
                      {data.lastRunBy && <> توسط {data.lastRunBy}</>}
                    </>
                  ) : (
                    'برای دیدن وضعیت، یک بار «بررسی الان» را بزنید.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {canAuto && (
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      role="switch"
                      aria-checked={auto}
                      checked={auto}
                      onChange={(e) => toggleAuto(e.target.checked)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    بررسی خودکار هر ۵ دقیقه
                  </label>
                )}
                <Button onClick={() => run()} loading={running} disabled={!canRun}>
                  بررسی الان
                </Button>
              </div>
            </div>

            {data?.services?.some((s) => s.latest) && (
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                {[
                  ['فعال', tally.up, 'text-emerald-700'],
                  ['کند', tally.slow, 'text-amber-700'],
                  ['قطع یا خطا', tally.problem, 'text-red-700'],
                  ['نامشخص (توکن، پیدا نشد…)', tally.other, 'text-slate-600'],
                ].map(([label, value, cls]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-600">{label}</dt>
                    <dd className={`text-xl font-semibold ${cls}`}>{fa(value)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {/* تنظیمات */}
          {config && !config.baseUrl && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-7 text-red-800">
              <p className="font-semibold">آدرس پایه‌ی سرویس‌ها تنظیم نشده است.</p>
              <p>
                مقدار <code dir="ltr">MAP_IR_BASE_URL</code> را در فایل <code dir="ltr">.env</code> سرور بگذارید و سرور را دوباره اجرا کنید.
              </p>
            </div>
          )}
          {config && <TokenSettings config={config} running={running} onSaved={() => {
            setToken('');
            return load();
          }} />}
          {needsToken && config.baseUrl && (
            <div className="rounded-2xl border border-line bg-white p-4">
              <label htmlFor="status-token" className="block text-sm font-medium text-slate-800">
                توکن موقت برای بررسی دستی
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <ApiTokenInput
                  id="status-token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  aria-describedby="status-token-help"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-plum-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-400"
                />
              </div>
              <p id="status-token-help" className="mt-2 text-xs leading-6 text-slate-600">
                این مقدار ذخیره نمی‌شود. برای بررسی خودکار، مدیر سیستم باید توکن پایش را ثبت کند.
              </p>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p className="font-medium">{error.message}</p>
              {error.details?.filter((d) => !/^[a-z_]+$/.test(d)).map((d) => (
                <p key={d} className="mt-1 text-xs">
                  {d}
                </p>
              ))}
            </div>
          )}

          {/* سرویس‌ها به تفکیک دسته */}
          {groups.map(([category, services]) => (
            <section key={category} aria-labelledby={`cat-${category}`} className="overflow-hidden rounded-2xl border border-line bg-white">
              <h2 id={`cat-${category}`} className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-800">
                {category}
              </h2>

              {/* جدول در صفحه‌ی بزرگ */}
              <table className="hidden w-full text-sm lg:table">
                <caption className="sr-only">وضعیت سرویس‌های {category}</caption>
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">سرویس</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">وضعیت</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">زمان پاسخ</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">میانگین ۲۴ ساعت</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">دسترس‌پذیری ۲۴ ساعت / ۷ روز</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">۴۰ بررسی اخیر</th>
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">آخرین مشکل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {services.map((s) => (
                    <tr key={s.id}>
                      <th scope="row" className="px-5 py-3 text-right font-normal">
                        <span className="block font-semibold text-slate-800">{s.name}</span>
                        <span className="text-xs text-slate-500" dir="ltr">
                          {s.enName}
                        </span>
                      </th>
                      <td className="px-3 py-3">
                        <OutcomePill outcome={s.latest?.outcome} />
                        {s.latest?.message && <span className="mt-1 block max-w-[14rem] text-xs text-slate-600">{s.latest.message}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <LatencyText value={s.latest?.durationMs} />
                      </td>
                      <td className="px-3 py-3">
                        <LatencyText value={s.avgLatency24h} />
                      </td>
                      <td className="px-3 py-3 text-slate-800">
                        {pct(s.uptime24h)} <span className="text-slate-400">/</span> {pct(s.uptime7d)}
                      </td>
                      <td className="px-3 py-3">
                        <HistoryBars history={s.history} />
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-600">
                        {s.lastProblem ? (
                          <span title={formatDateTime(s.lastProblem.checkedAt)}>
                            {OUTCOME_META[s.lastProblem.outcome]?.label} · {timeAgo(s.lastProblem.checkedAt)}
                          </span>
                        ) : (
                          'بدون مشکل ثبت‌شده'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* کارت در صفحه‌ی کوچک */}
              <ul className="divide-y divide-slate-100 lg:hidden">
                {services.map((s) => (
                  <li key={s.id} className="space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-slate-800">{s.name}</h3>
                        <p className="text-xs text-slate-500" dir="ltr">
                          {s.enName}
                        </p>
                      </div>
                      <OutcomePill outcome={s.latest?.outcome} />
                    </div>
                    {s.latest?.message && <p className="text-xs text-slate-600">{s.latest.message}</p>}
                    <dl className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-slate-500">زمان پاسخ</dt>
                        <dd>
                          <LatencyText value={s.latest?.durationMs} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">دسترس‌پذیری ۲۴ ساعت</dt>
                        <dd className="text-slate-800">{pct(s.uptime24h)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">۷ روز</dt>
                        <dd className="text-slate-800">{pct(s.uptime7d)}</dd>
                      </div>
                    </dl>
                    <HistoryBars history={s.history} />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <p className="text-xs leading-6 text-slate-600">
            هر بررسی یک درخواست نمونه‌ی ثابت (مختصات تهران) به هر سرویس می‌فرستد؛ همان درخواستی که در{' '}
            <Link href="/admin/service-tester" className="text-brand-700 underline-offset-2 hover:underline">
              تست سرویس‌ها
            </Link>{' '}
            ساخته می‌شود. پاسخ کندتر از {fa(SLOW_MS / 1000)} ثانیه «کند» حساب می‌شود. خطای توکن و محدودیت درخواست در درصد
            دسترس‌پذیری حساب نمی‌شوند. سابقه‌ی بررسی‌ها ۳۰ روز نگه داشته می‌شود.
          </p>
        </div>
      )}
    </AdminLayout>
  );
}
