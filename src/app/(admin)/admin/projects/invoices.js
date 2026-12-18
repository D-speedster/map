import { PAYMENT_METHODS, normalizeDigits } from '@/lib/sales-utils';
import { PLAN_DURATIONS, applyPlanChange, dayOffset, plans, upgradeOptions } from './model.js';

/*
 * فاکتور = صورت‌حساب یک دوره‌ی طرح.
 * { id, plan, type, days, start, end, issued, amount, status, note, applyOnPay, payment }
 * applyOnPay: «now» یا «reserve»؛ فاکتور دستی که طرحش تازه با پرداخت فعال یا رزرو می‌شود. تا آن موقع دوره ندارد.
 * payment: { date, method, reference, manual } برای فاکتوری که پرداختش ثبت شده.
 * amount به ریال است؛ عدد منفی یعنی بستانکاری مشتری (مثلاً اعتبار مانده هنگام ارتقاء)
 * و null یعنی مبلغ هنوز از سمت Map.ir محاسبه نشده است.
 */
export const invoiceTypes = { new: 'خرید', renew: 'تمدید', upgrade: 'ارتقاء' };
export const invoiceStates = {
  paid: ['پرداخت شده', 'success'],
  pending: ['در انتظار پرداخت', 'warning'],
  expired: ['منقضی', 'danger'],
  canceled: ['لغوشده', 'default'],
};

export function invoiceTotals(invoices = []) {
  const sum = (status) => invoices.reduce((total, i) => total + (i.status === status ? i.amount ?? 0 : 0), 0);
  const pending = invoices.filter((i) => i.status === 'pending');
  return { paid: sum('paid'), pending: sum('pending'), pendingCount: pending.length, unpriced: pending.some((i) => i.amount == null) };
}

function isReserveInvoice(invoice, reserved) {
  return reserved && ['paid', 'pending'].includes(invoice.status) && invoice.start === reserved.start && invoice.end === reserved.expiry;
}

/** فاکتورهای همه‌ی پروژه‌ها برای فهرست مرکزی، جدیدترین در بالا. */
export function filterInvoices(projects, { search = '', status = '' }) {
  const query = normalizeDigits(search.trim()).toLowerCase();
  return projects.flatMap((project) => (project.invoices || []).map((invoice) => ({ project, invoice })))
    .filter(({ project, invoice }) => (!status || invoice.status === status) &&
      [invoice.id, project.code, project.name, project.owner, project.org, project.email, project.mobile]
        .some((value) => normalizeDigits(String(value || '')).toLowerCase().includes(query)))
    .sort((a, b) => b.invoice.issued.localeCompare(a.invoice.issued) || b.invoice.id - a.invoice.id);
}

/** لغو طرح رزرو: فاکتور پرداخت‌نشده‌اش لغو می‌شود؛ فاکتور پرداخت‌شده دست نمی‌خورد. */
export function cancelReserveInvoice(project) {
  return (project.invoices || []).map((i) =>
    isReserveInvoice(i, project.reserved) && i.status === 'pending' ? { ...i, status: 'canceled' } : i);
}

/** با شروع فوری طرح جدید، طرح رزرو عقب می‌رود و دوره‌ی فاکتورش هم باید همراهش جابه‌جا شود. */
function moveReserveInvoice(previous, next) {
  return (previous.invoices || []).map((i) =>
    isReserveInvoice(i, previous.reserved) ? { ...i, start: next.reserved.start, end: next.reserved.expiry } : i);
}

function nextId(project) {
  return Math.max(project.code * 100, ...(project.invoices || []).map((i) => i.id)) + 1;
}

/** مبلغ ریالی با ارقام فارسی یا انگلیسی و جداکننده؛ ورودی نامعتبر یا صفر → null */
export function parseAmount(value) {
  const raw = normalizeDigits(String(value ?? '')).replace(/[,٬\s]/g, '');
  const amount = /^\d+$/.test(raw) ? Number(raw) : 0;
  return amount > 0 && Number.isSafeInteger(amount) ? amount : null;
}

const RESERVE_TAKEN = 'این پروژه از قبل طرح رزرو دارد. برای این فاکتور شروع از روز پرداخت را انتخاب کنید یا اول طرح رزرو را لغو کنید.';

/** صدور دستی: طرح پروژه عوض نمی‌شود تا وقتی فاکتور پرداخت شود. */
export function issueInvoice(project, draft, today) {
  const days = Number(draft.days);
  const amount = parseAmount(draft.amount);
  if (![project.plan, ...upgradeOptions(project)].includes(draft.plan)) throw new Error('پلن معتبر نیست.');
  if (!PLAN_DURATIONS.includes(days)) throw new Error('مدت طرح معتبر نیست.');
  if (!['now', 'reserve'].includes(draft.timing)) throw new Error('زمان شروع معتبر نیست.');
  if (amount == null) throw new Error('مبلغ را به ریال و بزرگ‌تر از صفر وارد کنید.');
  if (draft.timing === 'reserve' && project.reserved) throw new Error(RESERVE_TAKEN);
  const invoice = {
    id: nextId(project),
    plan: draft.plan,
    type: draft.plan === project.plan ? 'renew' : 'upgrade',
    days,
    start: null,
    end: null,
    issued: today,
    amount,
    status: 'pending',
    note: String(draft.note || '').trim().slice(0, 300),
    applyOnPay: draft.timing,
  };
  return { ...project, invoices: [invoice, ...(project.invoices || [])] };
}

function pendingInvoice(project, id) {
  const invoice = (project.invoices || []).find((i) => i.id === id);
  if (!invoice) throw new Error('فاکتور پیدا نشد.');
  if (invoice.status !== 'pending') throw new Error('این فاکتور دیگر در انتظار پرداخت نیست.');
  return invoice;
}

/** ثبت پرداخت دستی. برای فاکتور دستی، طرح هم همین‌جا فعال یا رزرو می‌شود. */
export function payInvoice(project, id, payment, today) {
  const invoice = pendingInvoice(project, id);
  const amount = invoice.amount ?? parseAmount(payment.amount);
  if (amount == null) throw new Error('مبلغ را به ریال و بزرگ‌تر از صفر وارد کنید.');
  if (!payment.date || payment.date > today) throw new Error('تاریخ پرداخت باید امروز یا قبل از آن باشد.');
  if (!PAYMENT_METHODS.includes(payment.method)) throw new Error('روش پرداخت معتبر نیست.');

  let next = project;
  let rows = project.invoices;
  let period = {};
  if (invoice.applyOnPay) {
    if (plans[invoice.plan] < plans[project.plan]) throw new Error('پلن پروژه بعد از صدور این فاکتور بالاتر رفته است. فاکتور را لغو و دوباره صادر کنید.');
    // اگر تا زمان پرداخت طرح قبلی تمام شده باشد، رزرو معنا ندارد و طرح از همان روز شروع می‌شود
    const timing = invoice.applyOnPay === 'reserve' && project.expiry >= today ? 'reserve' : 'now';
    if (timing === 'reserve' && project.reserved) throw new Error(RESERVE_TAKEN);
    next = applyPlanChange(project, { plan: invoice.plan, days: invoice.days, timing }, today);
    if (timing === 'now') rows = moveReserveInvoice(project, next);
    period = timing === 'reserve'
      ? { start: next.reserved.start, end: next.reserved.expiry }
      : { start: today, end: next.expiry };
  }
  const paid = {
    ...period,
    amount,
    status: 'paid',
    payment: { date: payment.date, method: payment.method, reference: String(payment.reference || '').trim().slice(0, 100), manual: true },
  };
  return { ...next, invoices: rows.map((i) => (i.id === id ? { ...i, ...paid } : i)) };
}

/** فقط فاکتور دستی؛ فاکتور تمدید و ارتقاء به طرحی وصل است که از قبل اعمال شده. */
export function cancelInvoice(project, id) {
  if (!pendingInvoice(project, id).applyOnPay) throw new Error('این فاکتور به طرح اعمال‌شده وصل است و جدا لغو نمی‌شود.');
  return { ...project, invoices: project.invoices.map((i) => (i.id === id ? { ...i, status: 'canceled' } : i)) };
}

/** بعد از تمدید یا ارتقاء: فاکتور جدید در انتظار پرداخت، و هماهنگ کردن فاکتور طرح رزرو قبلی. */
export function invoicesAfterPlanChange(previous, next, change, today) {
  const reserve = change.timing === 'reserve';
  const rows = reserve ? cancelReserveInvoice(previous) : moveReserveInvoice(previous, next);
  return [{
    id: nextId(previous),
    plan: change.plan,
    type: change.plan === previous.plan ? 'renew' : 'upgrade',
    days: Number(change.days),
    start: reserve ? next.reserved.start : today,
    end: reserve ? next.reserved.expiry : next.expiry,
    issued: today,
    amount: null,
    status: 'pending',
  }, ...rows];
}

// فقط برای داده‌ی نمونه؛ تعرفه‌ی واقعی نیست
const DEMO_MONTHLY = { 'پایه': 5000000, 'حرفه‌ای': 18000000, 'سازمانی': 60000000 };
const demoAmount = (plan, days) => DEMO_MONTHLY[plan] * (days === 365 ? 10 : 1);

export function withSampleInvoices(project, today) {
  const rows = [];
  const add = (plan, type, days, end, status = 'paid', amount = demoAmount(plan, days)) => {
    const start = dayOffset(end, 1 - days);
    rows.push({ plan, type, days, start, end, issued: start < today ? start : today, amount, status });
    return dayOffset(start, -1);
  };

  if (project.reserved) add(project.reserved.plan, 'renew', 365, project.reserved.expiry, 'pending');
  else if (project.expiry < today) add(project.plan, 'renew', 30, dayOffset(today, 29), 'pending');

  const before = project.plan === 'پایه' ? 'پایه' : project.plan === 'سازمانی' ? 'حرفه‌ای' : 'پایه';
  let end = add(project.plan, before === project.plan ? 'renew' : 'upgrade', 365, project.expiry);
  if (project.code % 2 === 0) add(before, 'renew', 30, end, 'expired');
  if (project.plan === 'سازمانی') end = add(before, 'upgrade', 30, end, 'paid', -14300000);
  end = add('پایه', 'renew', 365, end);
  add('پایه', 'new', 30, end);
  return { ...project, invoices: rows.map((row, i) => ({ id: project.code * 100 + rows.length - i, ...row })) };
}
