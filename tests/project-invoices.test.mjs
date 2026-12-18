import test from 'node:test';
import assert from 'node:assert/strict';
import { PAYMENT_METHODS } from '../src/lib/sales-utils.js';
import { applyPlanChange, sampleProjects } from '../src/app/(admin)/admin/projects/model.js';
import {
  cancelInvoice, cancelReserveInvoice, filterInvoices, invoiceTotals, invoicesAfterPlanChange, issueInvoice, payInvoice, withSampleInvoices,
} from '../src/app/(admin)/admin/projects/invoices.js';

const today = '2026-12-17';
const projects = sampleProjects(today).map((p) => withSampleInvoices(p, today));
const find = (code) => projects.find((p) => p.code === code);
const change = (p, c) => {
  const next = applyPlanChange(p, c, today);
  return { ...next, invoices: invoicesAfterPlanChange(p, next, c, today) };
};

test('شماره فاکتورها یکتاست و دوره‌ی طرح فعال فاکتور پرداخت‌شده دارد', () => {
  const ids = projects.flatMap((p) => p.invoices.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const p of projects) assert.ok(p.invoices.some((i) => i.end === p.expiry && i.plan === p.plan && i.status === 'paid'));
});

test('تمدید و ارتقاء فاکتور در انتظار پرداخت و بدون مبلغ ساختگی می‌سازد', () => {
  const renewed = change(find(814), { plan: 'حرفه‌ای', days: 365, timing: 'reserve' });
  const [invoice] = renewed.invoices;
  assert.deepEqual([invoice.type, invoice.status, invoice.amount, invoice.start], ['renew', 'pending', null, renewed.reserved.start]);
  const upgraded = change(renewed, { plan: 'سازمانی', days: 30, timing: 'now' });
  assert.equal(upgraded.invoices[0].type, 'upgrade');
  assert.equal(upgraded.invoices[1].start, upgraded.reserved.start); // فاکتور رزرو همراه طرح جابه‌جا شد
});

test('لغو یا جایگزینی رزرو فقط فاکتور پرداخت‌نشده‌ی همان رزرو را لغو می‌کند', () => {
  const p = find(812);
  assert.deepEqual(cancelReserveInvoice(p).map((i) => i.status), ['canceled', ...p.invoices.slice(1).map((i) => i.status)]);
  const replaced = change(p, { plan: 'سازمانی', days: 30, timing: 'reserve' });
  assert.deepEqual(replaced.invoices.slice(0, 2).map((i) => i.status), ['pending', 'canceled']);
  const paid = { ...p, invoices: p.invoices.map((i, n) => (n ? i : { ...i, status: 'paid' })) };
  assert.equal(cancelReserveInvoice(paid)[0].status, 'paid');
});

test('جمع‌ها بستانکاری را کم می‌کنند و فاکتور منقضی و لغوشده را نمی‌شمارند', () => {
  const rows = [['paid', 100], ['paid', -30], ['pending', 50], ['pending', null], ['expired', 70], ['canceled', 80]]
    .map(([status, amount]) => ({ status, amount }));
  assert.deepEqual(invoiceTotals(rows), { paid: 70, pending: 50, pendingCount: 2, unpriced: true });
});

const payment = { date: today, method: PAYMENT_METHODS[0], reference: '۱۲۳' };
const draft = { plan: 'حرفه‌ای', days: 30, timing: 'now', amount: '۱۸٬۰۰۰٬۰۰۰' };

test('صدور دستی طرح را عوض نمی‌کند و پرداخت دستی آن را اعمال می‌کند', () => {
  const p = find(809);
  const issued = issueInvoice(p, draft, today);
  const [invoice] = issued.invoices;
  assert.deepEqual([issued.plan, issued.expiry, invoice.status, invoice.amount, invoice.start], [p.plan, p.expiry, 'pending', 18000000, null]);
  const paid = payInvoice(issued, invoice.id, payment, today);
  assert.equal(paid.plan, 'حرفه‌ای');
  assert.deepEqual([paid.invoices[0].status, paid.invoices[0].start, paid.invoices[0].end], ['paid', today, paid.expiry]);
  assert.throws(() => payInvoice(paid, invoice.id, payment, today), /در انتظار پرداخت/); // پرداخت دوباره
});

test('فاکتور رزرو بعد از طرح فعلی می‌نشیند و اگر طرح تمام شده باشد از روز پرداخت شروع می‌شود', () => {
  const issued = issueInvoice(find(809), { ...draft, plan: 'پایه', timing: 'reserve' }, today);
  const { id } = issued.invoices[0];
  const paid = payInvoice(issued, id, payment, today);
  assert.equal(paid.invoices[0].start, paid.reserved.start);
  const late = payInvoice({ ...issued, expiry: '2026-12-01' }, id, payment, today);
  assert.deepEqual([late.reserved, late.invoices[0].start], [null, today]);
  assert.throws(() => issueInvoice(find(812), { ...draft, plan: 'سازمانی', timing: 'reserve' }, today), /رزرو/);
});

test('پرداخت فاکتور تمدید طرح را دوباره اعمال نمی‌کند و مبلغ نامشخص باید وارد شود', () => {
  const renewed = change(find(814), { plan: 'حرفه‌ای', days: 365, timing: 'reserve' });
  const { id } = renewed.invoices[0];
  assert.throws(() => payInvoice(renewed, id, payment, today), /مبلغ/);
  const paid = payInvoice(renewed, id, { ...payment, amount: '500' }, today);
  assert.deepEqual([paid.reserved, paid.expiry, paid.invoices[0].amount], [renewed.reserved, renewed.expiry, 500]);
  assert.throws(() => cancelInvoice(renewed, id), /لغو/);
});

test('ورودی نامعتبر رد می‌شود و فاکتور لغوشده قابل پرداخت نیست', () => {
  const p = find(809);
  for (const amount of ['', '0', '-5', 'abc']) assert.throws(() => issueInvoice(p, { ...draft, amount }, today), /مبلغ/);
  const issued = issueInvoice(p, draft, today);
  const { id } = issued.invoices[0];
  assert.throws(() => payInvoice(issued, id, { ...payment, date: '2026-12-18' }, today), /تاریخ/);
  assert.throws(() => payInvoice(issued, id, { ...payment, method: 'نامعلوم' }, today), /روش/);
  const canceled = cancelInvoice(issued, id);
  assert.equal(canceled.invoices[0].status, 'canceled');
  assert.throws(() => payInvoice(canceled, id, payment, today), /در انتظار پرداخت/);
});

test('فهرست مرکزی بر اساس وضعیت و جست‌وجو فیلتر می‌شود', () => {
  const pending = filterInvoices(projects, { status: 'pending' });
  assert.ok(pending.length && pending.every(({ invoice }) => invoice.status === 'pending'));
  assert.deepEqual([...new Set(filterInvoices(projects, { search: 'راه‌یار' }).map((r) => r.project.code))], [812]);
  const { id } = find(814).invoices[0];
  assert.equal(filterInvoices(projects, { search: id.toLocaleString('fa-IR', { useGrouping: false }) })[0].invoice.id, id);
});
