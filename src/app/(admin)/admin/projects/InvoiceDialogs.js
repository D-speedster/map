'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { PAYMENT_METHODS, formatJalaliDate } from '@/lib/sales-utils';
import { cancelInvoice, issueInvoice, payInvoice } from './data';
import { invoiceStates, invoiceTypes, parseAmount } from './invoices';
import { PLAN_DURATIONS, upgradeOptions } from './model';

const fa = (n) => Number(n).toLocaleString('fa-IR');
const field = 'mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-400';

export const durationLabel = (days) => (days === 365 ? 'یک سال' : `${fa(days)} روز`);

export function periodLabel(invoice) {
  if (invoice.start) return `${formatJalaliDate(invoice.start)} تا ${formatJalaliDate(invoice.end)}`;
  if (invoice.status === 'canceled') return '—';
  return invoice.applyOnPay === 'reserve' ? 'بعد از طرح فعلی' : 'از روز پرداخت';
}

export function Amount({ value }) {
  if (value == null) return <span className="text-slate-600">هنوز محاسبه نشده</span>;
  if (value < 0) return <>{fa(-value)} ریال <span className="text-xs text-slate-600">(بستانکار)</span></>;
  return <>{fa(value)} ریال</>;
}

export function InvoiceStatus({ status }) {
  const [label, variant] = invoiceStates[status];
  return <Badge variant={variant}>{label}</Badge>;
}

function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      dir="rtl"
      aria-labelledby="invoice-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%_-_1.5rem)] max-w-lg rounded-2xl p-5 text-right text-slate-800 shadow-xl backdrop:bg-slate-950/40 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="invoice-dialog-title" className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="بستن" className="rounded-lg px-2 text-xl hover:bg-slate-100">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}

function useSubmit(action) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(e) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.message || 'ثبت انجام نشد.');
      setBusy(false);
    }
  }
  return { run, busy, error: error && <p role="alert" className="text-sm text-red-700">{error}</p> };
}

function AmountField({ value, onChange }) {
  const parsed = parseAmount(value);
  return (
    <label className="block">
      مبلغ (ریال)
      <input className={field} dir="ltr" inputMode="numeric" required value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="mt-1 block min-h-4 text-xs text-slate-600">{parsed ? `${fa(parsed)} ریال` : ''}</span>
    </label>
  );
}

export function PayInvoiceDialog({ project, invoice, today, onClose, onDone }) {
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState(PAYMENT_METHODS[0]);
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const { run, busy, error } = useSubmit(async () => {
    await payInvoice(project.code, invoice.id, { date, method, reference, amount }, today);
    onDone(`پرداخت فاکتور ${invoice.id} ثبت شد${invoice.applyOnPay ? ' و طرح آن روی پروژه اعمال شد' : ''}.`);
  });

  return (
    <Dialog title={<>پرداخت دستی فاکتور <bdi>#{invoice.id}</bdi></>} onClose={onClose}>
      <form onSubmit={run} className="space-y-4 text-sm">
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">
          <bdi>{project.name}</bdi> · {invoiceTypes[invoice.type]} {invoice.plan} · {durationLabel(invoice.days)}
          <strong className="block text-sm text-slate-900"><Amount value={invoice.amount} /></strong>
        </p>
        {invoice.amount == null && <AmountField value={amount} onChange={setAmount} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <JalaliDateInput label="تاریخ پرداخت" required value={date} onChange={(e) => setDate(e.target.value)} />
          <label className="block">
            روش پرداخت
            <select className={field} value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          شماره پیگیری یا رسید (اختیاری)
          <input className={field} dir="auto" maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
        </label>
        {invoice.applyOnPay && (
          <p className="rounded-xl bg-brand-50 p-3 text-xs leading-6 text-slate-800">
            {invoice.applyOnPay === 'reserve' && project.expiry >= today
              ? 'با ثبت پرداخت، طرح این فاکتور بعد از پایان طرح فعلی رزرو می‌شود.'
              : 'با ثبت پرداخت، طرح این فاکتور از امروز جایگزین طرح فعلی پروژه می‌شود.'}
          </p>
        )}
        {error}
        <div className="flex gap-2">
          <Button type="submit" loading={busy}>ثبت پرداخت</Button>
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** صدور دستی. اگر «پرداخت دستی» انتخاب شود، همان فاکتور بعد از صدور برای ثبت پرداخت باز می‌شود. */
export function IssueInvoiceDialog({ projects, today, onClose, onDone }) {
  const [code, setCode] = useState(projects.length === 1 ? String(projects[0].code) : '');
  const project = projects.find((p) => String(p.code) === code);
  const [plan, setPlan] = useState('');
  const [days, setDays] = useState(365);
  const [timing, setTiming] = useState('now');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [payNow, setPayNow] = useState(false);
  const [issued, setIssued] = useState(null);
  const options = project ? [project.plan, ...upgradeOptions(project)] : [];
  const selectedPlan = options.includes(plan) ? plan : project?.plan;
  const canReserve = Boolean(project && project.expiry >= today && !project.reserved);
  const selectedTiming = canReserve ? timing : 'now';

  const { run, busy, error } = useSubmit(async () => {
    if (!project) throw new Error('پروژه را انتخاب کنید.');
    const invoice = await issueInvoice(project.code, { plan: selectedPlan, days, timing: selectedTiming, amount, note }, today);
    if (payNow) setIssued(invoice);
    else onDone(`فاکتور ${invoice.id} صادر شد و در انتظار پرداخت کاربر است.`);
  });

  if (issued) {
    return (
      <PayInvoiceDialog
        key="pay"
        project={project}
        invoice={issued}
        today={today}
        onClose={() => onDone(`فاکتور ${issued.id} صادر شد، ولی پرداختی ثبت نشد و در انتظار پرداخت است.`)}
        onDone={onDone}
      />
    );
  }

  return (
    <Dialog key="issue" title="صدور فاکتور" onClose={onClose}>
      <form onSubmit={run} className="space-y-4 text-sm">
        {projects.length === 1 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">
            <bdi>{project.name}</bdi> · {project.org || project.owner} · طرح فعلی {project.plan} تا {formatJalaliDate(project.expiry)}
          </p>
        ) : (
          <label className="block">
            پروژه
            <select className={field} required value={code} onChange={(e) => setCode(e.target.value)}>
              <option value="">انتخاب پروژه…</option>
              {projects.map((p) => <option key={p.code} value={p.code}>{p.name} · {p.code} · {p.owner}</option>)}
            </select>
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            طرح
            <select className={field} disabled={!project} value={selectedPlan || ''} onChange={(e) => setPlan(e.target.value)}>
              {options.map((name) => <option key={name} value={name}>{name} ({name === project.plan ? 'تمدید' : 'ارتقاء'})</option>)}
            </select>
          </label>
          <label className="block">
            مدت
            <select className={field} value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {PLAN_DURATIONS.map((d) => <option key={d} value={d}>{durationLabel(d)}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          شروع طرح
          <select className={field} value={selectedTiming} onChange={(e) => setTiming(e.target.value)}>
            <option value="now">از روز پرداخت، به‌جای طرح فعلی</option>
            <option value="reserve" disabled={!canReserve}>بعد از پایان طرح فعلی (رزرو)</option>
          </select>
          {project?.reserved && <span className="mt-1 block text-xs text-slate-600">این پروژه از قبل طرح رزرو دارد.</span>}
        </label>
        <AmountField value={amount} onChange={setAmount} />
        <label className="block">
          توضیح (اختیاری)
          <textarea className={field} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <fieldset>
          <legend className="mb-2">پرداخت</legend>
          <div className="grid gap-2">
            {[
              [false, 'کاربر پرداخت کند', 'فاکتور در پنل کاربر می‌ماند تا خودش پرداخت کند.'],
              [true, 'پرداخت دستی', 'بعد از صدور، همین‌جا مشخصات پرداخت را ثبت می‌کنید.'],
            ].map(([value, label, hint]) => (
              <label
                key={label}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${payNow === value ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}
              >
                <input type="radio" name="payer" checked={payNow === value} onChange={() => setPayNow(value)} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block font-medium">{label}</span>
                  <span className="block text-xs text-slate-600">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {error}
        <div className="flex gap-2">
          <Button type="submit" loading={busy}>{payNow ? 'صدور و ثبت پرداخت' : 'صدور فاکتور'}</Button>
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function InvoiceDetailsDialog({ project, invoice, onClose, onPay, onDone }) {
  const { run, busy, error } = useSubmit(async () => {
    await cancelInvoice(project.code, invoice.id);
    onDone(`فاکتور ${invoice.id} لغو شد.`);
  });
  const rows = [
    ['پروژه', <Link key="project" href={`/admin/projects/${project.code}`} className="text-brand-700 hover:underline"><bdi>{project.name} (#{project.code})</bdi></Link>],
    ['مشتری', project.org || project.owner],
    ['طرح', `${invoice.plan} (${invoiceTypes[invoice.type]})`],
    ['مدت', durationLabel(invoice.days)],
    ['دوره', periodLabel(invoice)],
    ['تاریخ صدور', formatJalaliDate(invoice.issued)],
    ...(invoice.payment ? [
      ['تاریخ پرداخت', formatJalaliDate(invoice.payment.date)],
      ['روش پرداخت', `${invoice.payment.method}${invoice.payment.manual ? ' (ثبت دستی)' : ''}`],
      ['شماره پیگیری', invoice.payment.reference || '—'],
    ] : []),
    ...(invoice.note ? [['توضیح', invoice.note]] : []),
  ];

  return (
    <Dialog title={<>فاکتور <bdi>#{invoice.id}</bdi> <InvoiceStatus status={invoice.status} /></>} onClose={onClose}>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-600">{label}</dt>
            <dd className="mt-1 break-words font-medium text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="my-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
        مبلغ <strong className="text-base"><Amount value={invoice.amount} /></strong>
      </p>
      {error}
      <div className="mt-3 flex flex-wrap gap-2">
        {invoice.status === 'pending' && <Button onClick={onPay}>پرداخت دستی</Button>}
        <Button variant="secondary" onClick={onClose}>بستن</Button>
        {invoice.status === 'pending' && invoice.applyOnPay && (
          <Button
            variant="danger-subtle"
            loading={busy}
            className="mr-auto"
            onClick={() => window.confirm(`فاکتور ${invoice.id} لغو شود؟ بعد از لغو دیگر قابل پرداخت نیست.`) && run()}
          >
            لغو فاکتور
          </Button>
        )}
      </div>
    </Dialog>
  );
}
