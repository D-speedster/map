/**
 * تطبیق فاکتورهای آنلاین یک ماه با گزارش تراکنش‌های زرین‌پال (خالص، مشترک سرور و مرورگر).
 * از گزارش فقط شماره‌ی تراکنش، شماره‌ی فاکتور، مبلغ، زمان و وضعیت نگه داشته می‌شود؛ شماره‌ی کارت و IP ذخیره نمی‌شود.
 */
import { parseSourceDate } from '@/lib/dates';
import { jalaaliToIso } from '@/lib/jalali';
import { normalizeDigits } from '@/lib/sales-utils';
import { computeRow, inMonth, needsReview, ONLINE, parseRial } from '@/lib/tax-invoices';

const CONFIRMED = 'تایید شده';
const COLUMNS = {
  ref: 'شماره تراکنش', amount: 'مبلغ(ریال)', status: 'وضعیت تراکنش', day: 'تاریخ ایجاد', time: 'زمان ایجاد', description: 'توضیحات پرداخت',
};
const REFUND = 'مبلغ استرداد شده';
// زمان زرین‌پال شروع پرداخت است و زمان دیتابیس چند دقیقه بعد؛ پرداخت آخرین دقیقه‌های ماه در ماه بعد ثبت می‌شود
const MONTH_EDGE_MS = 30 * 60 * 1000;

const clean = (value) => normalizeDigits(String(value ?? '')).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ئ/g, 'ی').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();

/** rows: خروجی readFirstSheet */
export function parseGatewayReport(rows) {
  const header = Object.fromEntries(Object.entries(rows[0] || {}).map(([column, name]) => [clean(name).replace(/ ?\( ?/g, '(').replace(/ \)/g, ')'), column]));
  const missing = Object.values(COLUMNS).filter((name) => !header[name]);
  if (missing.length) return { transactions: [], errors: [`این فایل گزارش تراکنش‌های زرین‌پال نیست. ستون‌های پیدا‌نشده: ${missing.join('، ')}`] };

  const errors = [];
  const transactions = [];
  rows.slice(1).forEach((row, index) => {
    const get = (name) => clean(row[header[name]]);
    if (!Object.values(row).some((value) => clean(value))) return;
    const ref = get(COLUMNS.ref);
    const amount = parseRial(get(COLUMNS.amount));
    const day = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(get(COLUMNS.day));
    const time = /^\d{2}:\d{2}(:\d{2})?$/.test(get(COLUMNS.time)) ? get(COLUMNS.time) : '00:00:00';
    const at = day && parseSourceDate(`${jalaaliToIso(Number(day[1]), Number(day[2]), Number(day[3]))} ${time}`);
    if (!ref || amount == null || !at) {
      errors.push(`ردیف ${index + 2}: شماره، مبلغ یا تاریخ تراکنش معتبر نیست.`);
      return;
    }
    transactions.push({
      ref,
      amount,
      at: at.toISOString(),
      invoiceId: /شماره فاکتور ?: ?(\d+)/.exec(get(COLUMNS.description))?.[1] || null,
      status: get(COLUMNS.status),
      refunded: Boolean(header[REFUND]) && !['', '0'].includes(get(REFUND)),
    });
  });
  if (!errors.length && !transactions.length) errors.push('فایل زرین‌پال هیچ تراکنشی ندارد.');
  if (new Set(transactions.map((t) => t.ref)).size !== transactions.length) errors.push('شماره‌ی تراکنش تکراری در فایل زرین‌پال هست.');
  return errors.length ? { transactions: [], errors: errors.slice(0, 5) } : { transactions, errors: [] };
}

const rowTotal = (row, batch) => row.paidAmount ?? computeRow(row, batch.vatPercent).total;

/**
 * matched: [{ row, transaction }]          فاکتور و پرداخت با مبلغ برابر
 * different: [{ row, transaction }]        شماره‌ی فاکتور یکی است ولی مبلغ نه
 * withoutPayment: [row]                    فاکتور آنلاینی که پرداختش در گزارش نیست
 * withoutInvoice: [transaction]            پرداخت این ماه که فاکتور ندارد
 * refunded: [{ row, transaction }]         فاکتورِ پرداختی که در زرین‌پال استرداد دارد
 */
export function reconcile(batch, rows) {
  const online = rows.filter((row) => row.collectedVia === ONLINE);
  const open = new Set((batch.gatewayRows || []).filter((t) => t.status === CONFIRMED));
  const result = { matched: [], different: [], withoutPayment: [], withoutInvoice: [], refunded: [], count: 0, total: 0 };
  const take = (row, transaction) => {
    open.delete(transaction);
    const pair = { row, transaction };
    (transaction.amount === rowTotal(row, batch) ? result.matched : result.different).push(pair);
    if (transaction.refunded) result.refunded.push(pair);
    result.count += 1;
    result.total += transaction.amount;
  };

  const rest = [];
  for (const row of online) {
    const found = row.sourceInvoiceId && [...open].find((t) => t.invoiceId === row.sourceInvoiceId);
    if (found) take(row, found);
    else rest.push(row);
  }
  for (const row of rest) {
    // فاکتور آنلاینی که دستی اضافه شده شماره ندارد و با مبلغ پیدا می‌شود
    const found = !row.sourceInvoiceId && [...open].find((t) => t.amount === rowTotal(row, batch) && inMonth(new Date(t.at), batch));
    if (found) take(row, found);
    else result.withoutPayment.push(row);
  }
  for (const transaction of open) {
    const at = new Date(transaction.at);
    const belongs = inMonth(at, batch) && inMonth(new Date(at.getTime() + MONTH_EDGE_MS), batch);
    if (belongs && !transaction.refunded) result.withoutInvoice.push(transaction);
  }
  result.ok = !result.different.length && !result.withoutPayment.length && !result.withoutInvoice.length;
  return result;
}

/** چرا هنوز نمی‌شود این ماه را نهایی کرد؟ فهرست خالی یعنی آماده است. */
export function finalizeBlockers(batch, rows) {
  if (!rows.length) return ['این ماه هیچ فاکتوری ندارد.'];
  const fa = (n) => n.toLocaleString('fa-IR');
  const blockers = [];
  const pending = rows.filter((row) => needsReview(row, batch)).length;
  if (pending) blockers.push(`${fa(pending)} فاکتور هنوز بررسی می‌خواهد.`);
  if (batch.gatewayRows) {
    if (!reconcile(batch, rows).ok) blockers.push('فاکتورها با گزارش زرین‌پال یکی نیستند.');
  } else if (rows.some((row) => row.collectedVia === ONLINE)) blockers.push('گزارش زرین‌پال این ماه بارگذاری نشده است.');
  return blockers;
}
