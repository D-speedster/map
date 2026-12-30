'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import FilePicker from '@/components/ui/FilePicker';

const fa = (n) => (n === null || n === undefined ? '—' : new Intl.NumberFormat('fa-IR').format(n));

const FILE_GUIDE = [
  { file: '01_customers.sql', out: 'customers.csv', required: true },
  { file: '02_plans.sql', out: 'plans.csv', required: true },
  { file: '03_subscriptions.sql', out: 'subscriptions.csv', required: true },
  { file: '04_current_plans.sql', out: 'current_plans.csv', required: false },
  { file: '05_scheduled_subscriptions.sql', out: 'scheduled_subscriptions.csv', required: false },
  { file: '06_validation.sql', out: 'validation.csv', required: false },
];

function StatCard({ title, items }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
      <h3 className="text-sm font-semibold text-slate-800 mb-3">{title}</h3>
      <dl className="space-y-1.5 text-sm">
        {items
          .filter((it) => !it.hideZero || it.value)
          .map((it) => (
            <div key={it.label} className="flex items-center justify-between">
              <dt className="text-slate-500">{it.label}</dt>
              <dd className={`font-semibold ${it.className || 'text-slate-900'}`}>{fa(it.value)}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

function IssueTable({ title, rows, total, variant }) {
  if (!total) return null;
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
      <div className="flex items-center gap-2 mb-3">
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        <Badge variant={variant}>{fa(total)}</Badge>
        {total > rows.length && <span className="text-xs text-slate-500">({fa(rows.length)} مورد اول نمایش داده شده)</span>}
      </div>
      <div className="max-h-72 overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="text-slate-500 sticky top-0 bg-white">
            <tr>
              <th className="text-right py-1.5 pl-3 font-medium">فایل</th>
              <th className="text-right py-1.5 pl-3 font-medium">ردیف</th>
              <th className="text-right py-1.5 font-medium">توضیح</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="py-1.5 pl-3 text-slate-600 whitespace-nowrap" dir="ltr">{r.file}</td>
                <td className="py-1.5 pl-3 text-slate-600">{r.row ? fa(r.row) : '—'}</td>
                <td className="py-1.5 text-slate-800">{r.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MapirImportPage() {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [timezone, setTimezone] = useState('tehran');
  const [supersedeLegacy, setSupersedeLegacy] = useState(true);
  const [onlyUsedPlans, setOnlyUsedPlans] = useState(true);
  const [retireMissingPlans, setRetireMissingPlans] = useState(false);
  const [loading, setLoading] = useState(null); // null | 'preview' | 'apply'
  const [error, setError] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [result, setResult] = useState(null);

  const resetResult = () => {
    setResult(null);
    setDuplicate(null);
    setError(null);
  };

  const send = async (mode, recheck = false) => {
    setDuplicate(null);
    if (mode === 'preview') setResult(null);
    setLoading(mode);
    setError(null);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      fd.append('mode', mode);
      fd.append('recheck', String(recheck));
      fd.append('timezone', timezone);
      fd.append('supersedeLegacy', String(supersedeLegacy));
      fd.append('onlyUsedPlans', String(onlyUsedPlans));
      fd.append('retireMissingPlans', String(retireMissingPlans));
      const res = await fetch('/api/sales/mapir-import', { method: 'POST', body: fd });
      const json = await res.json();
      if (!json.success) {
        setError({ message: json.message, details: json.errors || [] });
        if (mode === 'apply') setResult(null);
        return;
      }
      if (json.data.duplicate) {
        setResult(null);
        setDuplicate(json.message);
        return;
      }
      setResult({ ...json.data, recheck, message: json.message });
    } catch (err) {
      setError({ message: err.message || 'ارتباط با سرور برقرار نشد.', details: [] });
    } finally {
      setLoading(null);
    }
  };

  const handleApply = () => {
    if (!result || result.mode !== 'preview') return;
    const s = result.summary;
    const ok = window.confirm(
      `این تغییرات در دیتابیس CRM ثبت می‌شود:\n` +
        `• مشتری جدید: ${fa(s.customers.created)} | به‌روزرسانی: ${fa(s.customers.updated)} | وصل‌شده: ${fa(s.customers.linked)}\n` +
        `• اشتراک جدید: ${fa(s.subscriptions.created)} | به‌روزرسانی: ${fa(s.subscriptions.updated)}\n` +
        `• پلن جدید: ${fa(s.plans.created)} | غیرفعال شدن پلن‌های خارج از فایل: ${fa(s.plans.retired)}\n\n` +
        `ادامه می‌دهید؟`
    );
    if (ok) send('apply', result.recheck);
  };

  const s = result?.summary;
  const checks = result?.checks;
  const applied = result?.mode === 'apply';

  // بعد از پیش‌نمایش، ثبت قدم اصلی است
  const canApply = !!result?.hasChanges && result.mode === 'preview';

  return (
    <AdminLayout title="ورود از Map.ir">
      <div className="space-y-6">
        {/* راهنما */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">همگام‌سازی همهٔ کاربران و پروژه‌ها</h2>
              <p className="text-xs text-slate-500 mt-1">
                هر بار خروجی کامل بگیرید و همین‌جا وارد کنید. رکوردها بر اساس شناسه‌ی Map.ir به‌روز می‌شوند، تکراری
                ساخته نمی‌شود و چیزی حذف نمی‌شود. هر پروژه یک ردیف دارد. کاربران بدون پروژه در فهرست مشتریان نمایش داده می‌شوند.
              </p>
            </div>
            <Link href="/admin/sales" className="text-sm text-brand-700 hover:underline whitespace-nowrap">
              بازگشت به مشتریان
            </Link>
          </div>

          <p className="text-xs leading-6 text-brand-700">برای محاسبهٔ تمدیدها، فایل اشتراک‌های آینده را هم انتخاب کنید. دوره‌های پیوستهٔ همان پلن به اعتبار اشتراک فعال اضافه می‌شوند.</p>
          <details>
          <summary className="cursor-pointer text-sm text-brand-700 mb-2">راهنمای استخراج و نام فایل‌ها</summary>
          <ol className="list-decimal pr-5 space-y-1 text-sm text-slate-700">
            <li>در pgAdmin، فایل‌های پوشهٔ scripts نسخهٔ جدید را اجرا کنید. فایل قدیمیِ محدود به حساب حقوقی، همهٔ کاربران را پوشش نمی‌دهد.</li>
            <li>برای تشخیص نوع حساب و مالک هر پروژه، ستون‌های <code>account_type</code> و <code>user_source_id</code> را در خروجی مشتریان نگه دارید.</li>
            <li>
              نتیجه را با <span className="font-medium">Save results to file</span> به‌صورت CSV، با Encoding{' '}
              <span dir="ltr">UTF-8</span> و همراه با سرستون ذخیره کنید.
            </li>
            <li>همه‌ی فایل‌ها را با هم در کادر زیر انتخاب کنید و «بررسی و پیش‌نمایش» را بزنید.</li>
            <li>اگر پیش‌نمایش درست بود، «ثبت در CRM» را بزنید.</li>
          </ol>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {FILE_GUIDE.map((g) => (
              <div key={g.file} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span dir="ltr" className="text-slate-700">
                  {g.file} → {g.out}
                </span>
                <Badge variant={g.required ? 'primary' : 'default'}>{g.required ? 'الزامی' : 'اختیاری'}</Badge>
              </div>
            ))}
          </div>
          </details>
          <p className="mt-3 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            فایل‌های خروجی اطلاعات مشتریان را دارند. آن‌ها را در جای خصوصی نگه دارید و داخل Git نگذارید.
          </p>
        </div>

        {/* انتخاب فایل و تنظیمات */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
          <div>
            <label htmlFor="mapir-csv" className="block text-sm font-medium text-slate-700 mb-2">فایل‌های CSV</label>
            <FilePicker
              id="mapir-csv"
              large
              inputRef={inputRef}
              disabled={!!loading}
              accept=".csv,text/csv"
              multiple
              fileNames={files.map((f) => f.name)}
              hint="می‌توانید چند فایل را با هم انتخاب کنید یا روی این کادر بکشید."
              onChange={(e) => {
                setFiles(Array.from(e.target.files || []));
                resetResult();
              }}
            />
            {files.length > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                {fa(files.length)} فایل انتخاب شد: <span dir="ltr">{files.map((f) => f.name).join(', ')}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">منطقه‌ی زمانی تاریخ‌ها</label>
              <select
                disabled={!!loading} value={timezone}
                onChange={(e) => {
                  setTimezone(e.target.value);
                  resetResult();
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-plum-400"
              >
                <option value="tehran">به وقت تهران</option>
                <option value="utc">UTC</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">
                فقط برای تاریخ‌هایی به کار می‌رود که در CSV بدون offset (مثل <span dir="ltr">+03:30</span>) آمده‌اند.
              </p>
            </div>

            <div>
              <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!!loading}
                  checked={onlyUsedPlans}
                  onChange={(e) => {
                    setOnlyUsedPlans(e.target.checked);
                    resetResult();
                  }}
                  className="mt-1"
                />
                <span>
                  فقط پلن‌هایی ساخته شوند که اشتراک دارند
                  <span className="block text-xs text-slate-500 mt-0.5">
                    پلن‌هایی از plans.csv که هیچ اشتراکی در فایل اشتراک‌ها ندارند وارد CRM نمی‌شوند.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!!loading}
                  checked={retireMissingPlans}
                  onChange={(e) => {
                    setRetireMissingPlans(e.target.checked);
                    resetResult();
                  }}
                  className="mt-1"
                />
                <span>
                  پلن‌های Map.ir که در plans.csv نیستند غیرفعال شوند
                  <span className="block text-xs text-slate-500 mt-0.5">
                    فقط وقتی روشن کنید که plans.csv فهرست کامل پلن‌های فعلی است. پلن‌های دستی و مقصدهای ادغام دست نمی‌خورند.
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!!loading}
                  checked={supersedeLegacy}
                  onChange={(e) => {
                    setSupersedeLegacy(e.target.checked);
                    resetResult();
                  }}
                  className="mt-1"
                />
                <span>
                  اشتراک‌های قدیمیِ مشتریانی که از روی کد پروژه به Map.ir وصل می‌شوند «جایگزین‌شده» شوند
                  <span className="block text-xs text-slate-500 mt-0.5">
                    حذف نمی‌شوند و در تاریخچه می‌مانند؛ فقط از فهرست اشتراک‌های فعال خارج می‌شوند تا با اشتراک‌های
                    Map.ir تکراری نشوند.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button variant={canApply ? 'secondary' : 'primary'} onClick={() => send('preview')} loading={loading === 'preview'} disabled={!files.length || !!loading}>
              بررسی و پیش‌نمایش
            </Button>
            <Button
              variant={canApply ? 'primary' : 'secondary'}
              onClick={handleApply}
              loading={loading === 'apply'}
              disabled={!canApply || !!loading}
            >
              ثبت در CRM
            </Button>
            {applied && (
              <Button
                variant="secondary"
                onClick={() => {
                  setFiles([]);
                  resetResult();
                  if (inputRef.current) inputRef.current.value = '';
                }}
              >
                ورود جدید
              </Button>
            )}
          </div>
        </div>

        {duplicate && (
          <div className="flex flex-wrap gap-3 items-center justify-between bg-brand-50 text-brand-900 p-4 text-sm rounded-xl">
            <span>{duplicate}</span>
            <Button size="sm" onClick={() => send('preview', true)}>بررسی مجدد با داده‌های فعلی CRM</Button>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">
            <p className="font-medium">{error.message}</p>
            {error.details?.length > 0 && (
              <ul className="list-disc pr-5 mt-2 space-y-1">
                {error.details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl p-4 text-sm border ${
                applied ? 'bg-green-50 border-green-200 text-green-800' : 'bg-brand-50 border-brand-200 text-brand-800'
              }`}
            >
              <p className="font-medium">{result.message}</p>
              {s.plans.retired > 0 && (
                <p className="text-sm mt-2 text-amber-800">
                  {fa(s.plans.retired)} پلن قبلی در فایل نیست. {applied ? 'این پلن‌ها غیرفعال شدند.' : 'فقط اگر فهرست کامل است ثبت کنید. این پلن‌ها غیرفعال خواهند شد.'}
                </p>
              )}
              {!s.plans.retired && s.plans.missingFromFile > 0 && (
                <p className="text-sm mt-2 text-amber-800">
                  {fa(s.plans.missingFromFile)} پلن فعال Map.ir در plans.csv نیست و دست نمی‌خورد. اگر فهرست کامل است، گزینه‌ی غیرفعال‌سازی را روشن کنید.
                </p>
              )}
              <p className="text-xs mt-1">
                فایل‌های شناسایی‌شده:{' '}
                {result.detected.map((d) => `${d.label} (${fa(d.rows)} ردیف)`).join('، ')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard
                title="مشتریان"
                items={[
                  { label: 'کاربران یکتا در فایل', value: s.customers.uniqueUsers },
                  { label: 'کاربران بدون پروژه', value: s.customers.withoutProject },
                  { label: 'جدید', value: s.customers.created, className: 'text-green-700' },
                  { label: 'به‌روزرسانی', value: s.customers.updated, className: 'text-brand-700' },
                  { label: 'مشتری قدیمی وصل‌شده', value: s.customers.linked, className: 'text-brand-700' },
                  { label: 'بدون تغییر', value: s.customers.unchanged },
                  { label: 'رد شده', value: s.customers.skipped, className: 'text-red-700', hideZero: true },
                  { label: 'بایگانی‌شده در Map.ir', value: s.customers.archived },
                ]}
              />
              <StatCard
                title="اشتراک‌ها"
                items={[
                  { label: 'جدید', value: s.subscriptions.created, className: 'text-green-700' },
                  { label: 'به‌روزرسانی', value: s.subscriptions.updated, className: 'text-brand-700' },
                  { label: 'بدون تغییر', value: s.subscriptions.unchanged },
                  { label: 'رد شده', value: s.subscriptions.skipped, className: 'text-red-700', hideZero: true },
                  { label: 'اشتراک دارای تمدید پیوسته', value: s.subscriptions.renewed, hideZero: true },
                  { label: 'دورهٔ آیندهٔ اعمال‌نشده', value: s.subscriptions.scheduledIgnored, hideZero: true },
                  { label: 'اشتراک قدیمی جایگزین‌شده', value: s.legacySubscriptionsSuperseded, hideZero: true },
                  {
                    label: 'فعالِ هم‌زمان که جایگزین‌شده ثبت می‌شود',
                    value: s.subscriptions.activeConflictsResolved,
                    hideZero: true,
                  },
                ]}
              />
              <StatCard
                title={`پلن‌ها · ${fa(s.plans.fileCount)} ردیف در فایل`}
                items={[
                  { label: 'جدید', value: s.plans.created, className: 'text-green-700' },
                  { label: 'غیرفعال‌سازی پلن‌های قبلی خارج از فایل', value: s.plans.retired, hideZero: true },
                  { label: 'پلن فعال خارج از فایل (دست نخورد)', value: s.plans.retired ? 0 : s.plans.missingFromFile || 0, hideZero: true },
                  { label: 'شناسه‌های ناشناخته در اشتراک‌ها', value: s.plans.missingReferences, hideZero: true },
                  { label: 'به‌روزرسانی', value: s.plans.updated, className: 'text-brand-700' },
                  { label: 'پلن قدیمی وصل‌شده', value: s.plans.linked, className: 'text-brand-700' },
                  { label: 'بدون تغییر', value: s.plans.unchanged },
                  { label: 'بدون اشتراک (ساخته نشد)', value: s.plans.unusedSkipped || 0, hideZero: true },
                  { label: 'حذف‌شده در CRM (نادیده گرفته شد)', value: s.plans.removedInCrm || 0, hideZero: true },
                  { label: 'رد شده', value: s.plans.skipped, className: 'text-red-700', hideZero: true },
                ]}
              />
            </div>

            {checks?.validation && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <h3 className="text-sm font-semibold text-slate-800 mb-1">مقایسه با validation.csv</h3>
                <p className="text-xs text-slate-500 mb-2">اگر فایل کنترل همهٔ پلن‌های قدیمی را می‌شمارد، از نسخهٔ هماهنگ scripts/06_validation.sql استفاده کنید. تعداد قابل ورود از plans.csv تعیین می‌شود.</p>
                <p className="text-xs text-slate-500 mb-3">
                  زمان استخراج: <span dir="ltr">{checks.validation.extractionTime || '—'}</span> | منطقه‌ی زمانی نشست
                  دیتابیس: <span dir="ltr">{checks.validation.dbTimezone || '—'}</span>
                </p>
                <table className="w-full text-sm">
                  <thead className="text-xs text-slate-500">
                    <tr>
                      <th className="text-right py-1 font-medium">مورد</th>
                      <th className="text-right py-1 font-medium">طبق کنترل</th>
                      <th className="text-right py-1 font-medium">در فایل‌ها</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {checks.validation.rows.map((r) => (
                      <tr key={r.label}>
                        <td className="py-1.5">{r.label}</td>
                        <td className="py-1.5">{fa(r.expected)}</td>
                        <td className="py-1.5">{fa(r.actual)}</td>
                        <td className="py-1.5">
                          {r.ok === null ? (
                            <Badge>فایل نیست</Badge>
                          ) : r.ok ? (
                            <Badge variant="success">برابر</Badge>
                          ) : (
                            <Badge variant="danger">نابرابر</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {Number(checks.validation.clientsWithoutMatchingActivePeriod) > 0 && (
                  <p className="text-xs text-amber-700 mt-3">
                    طبق کنترل، {fa(Number(checks.validation.clientsWithoutMatchingActivePeriod))} مشتری در Map.ir دوره‌ی
                    فعالِ منطبق با پلن فعلی‌شان ندارند.
                  </p>
                )}
              </div>
            )}

            {checks?.currentPlans && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-semibold text-slate-800">مقایسه با پلن فعلی در Map.ir</h3>
                  <Badge variant={checks.currentPlans.mismatchCount ? 'warning' : 'success'}>
                    {checks.currentPlans.mismatchCount
                      ? `${fa(checks.currentPlans.mismatchCount)} اختلاف`
                      : 'بدون اختلاف'}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  فقط گزارش است و چیزی را اصلاح نمی‌کند. {fa(checks.currentPlans.checked)} مشتری بررسی شد.
                </p>
                {checks.currentPlans.samples.length > 0 && (
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-50">
                        {checks.currentPlans.samples.map((m) => (
                          <tr key={m.customerSourceId}>
                            <td className="py-1.5 pl-3 whitespace-nowrap text-slate-500">{fa(Number(m.customerSourceId))}</td>
                            <td className="py-1.5 pl-3">{m.name}</td>
                            <td className="py-1.5 text-slate-700">{m.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {(checks?.unmatchedLegacy?.count > 0 || checks?.missingFromExport?.count > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {checks.unmatchedLegacy.count > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                    <h3 className="text-sm font-semibold text-slate-800 mb-1">
                      مشتریان CRM که به Map.ir وصل نشدند ({fa(checks.unmatchedLegacy.count)})
                    </h3>
                    <p className="text-xs text-slate-500 mb-2">
                      این‌ها شناسه‌ی Map.ir ندارند و کد پروژه‌شان در خروجی پیدا نشد. دست نمی‌خورند.
                    </p>
                    <ul className="text-xs text-slate-700 space-y-1 max-h-48 overflow-y-auto">
                      {checks.unmatchedLegacy.samples.map((c) => (
                        <li key={c.id}>
                          <Link href={`/admin/sales/${c.id}`} className="hover:underline">
                            {c.name}
                          </Link>
                          {c.projectCode ? <span className="text-slate-500"> — کد {fa(c.projectCode)}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {checks.missingFromExport.count > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                    <h3 className="text-sm font-semibold text-slate-800 mb-1">
                      در CRM هست ولی در خروجی نیامده ({fa(checks.missingFromExport.count)})
                    </h3>
                    <p className="text-xs text-slate-500 mb-2">حذف نمی‌شوند؛ اگر لازم است دستی بایگانی کنید.</p>
                    <ul className="text-xs text-slate-700 space-y-1 max-h-48 overflow-y-auto">
                      {checks.missingFromExport.samples.map((c) => (
                        <li key={c.id}>
                          <Link href={`/admin/sales/${c.id}`} className="hover:underline">
                            {c.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <IssueTable title="خطاها (این ردیف‌ها وارد نمی‌شوند)" rows={result.issues.errors} total={result.issues.errorCount} variant="danger" />
            <IssueTable title="هشدارها" rows={result.issues.warnings} total={result.issues.warningCount} variant="warning" />
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
