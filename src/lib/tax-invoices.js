/**
 * فاکتورهای مالیاتی ماهانه: محاسبه‌ی خالص، مشترک بین سرور و مرورگر.
 *
 * فایل پرداخت‌های Map.ir به تومان است و فاکتور مالیاتی به ریال؛ تبدیل فقط در parsePayments انجام می‌شود
 * و از آن به بعد همه‌ی مبلغ‌ها ریال‌اند.
 */
import { parseCsv } from '@/lib/csv';
import { parseSourceDate } from '@/lib/dates';
import { getTehranGregorianDateString, isoToJalaali, JALALI_MONTHS, toPersianDigits } from '@/lib/jalali';
import { normalizeDigits } from '@/lib/sales-utils';
import { buildXlsx } from '@/lib/xlsx-write';

export const VAT_PERCENT = 10;
export const ONLINE = 'زرین‌پال';
// ترتیب شیت: اول دستی و قراردادی، بعد حقوقی، بعد حقیقی
export const SECTIONS = { manual: 'دستی و قراردادی', legal: 'حقوقی آنلاین', natural: 'حقیقی آنلاین' };
export const KINDS = { legal: 'حقوقی', natural: 'حقیقی' };

/**
 * نام پلن از روی قیمت ماهانه (ریال، بدون مالیات). مبلغ و مدت از خود فایل می‌آید و این فهرست فقط نام را می‌دهد؛
 * پس با تغییر تعرفه، ردیف‌های قیمت جدید «پلن نامشخص» می‌شوند و ماه‌های قبل عوض نمی‌شوند.
 */
export const PLAN_BY_MONTHLY_PRICE = {
  18000000: 'استارت‌آپ',
  62000000: 'حرفه‌ای',
  120000000: 'اقتصادی',
  550000000: 'سازمانی پلاس',
};

const REQUIRED_COLUMNS = [
  'paid_amount', 'paid_at', 'from_date', 'to_date', 'cost', 'national_number', 'company', 'postalcode',
  'national_identity', 'financial_code', 'account_type', 'client_id', 'invoice_id',
];
const MAX_AMOUNT = 1e14;

export const monthLabel = ({ year, month }) => `${JALALI_MONTHS[month - 1]} ${toPersianDigits(year)}`;

const clean = (value) => {
  const text = normalizeDigits(String(value ?? '')).trim();
  return /^null$/i.test(text) ? '' : text;
};
const digitsOnly = (value) => clean(value).replace(/[\s-]/g, '');

/** عدد صحیح نامنفی با ارقام فارسی یا انگلیسی و جداکننده؛ خالی یا نامعتبر → null */
export function parseRial(value) {
  const raw = clean(value).replace(/[,٬]/g, '');
  if (!/^\d+$/.test(raw)) return null;
  const amount = Number(raw);
  return amount <= MAX_AMOUNT ? amount : null;
}

function tomanToRial(value) {
  const match = /^(\d+)(?:\.(\d*))?$/.exec(clean(value).replace(/[,٬]/g, ''));
  if (!match || /[1-9]/.test((match[2] || '').slice(1))) return null;
  const amount = Number(match[1]) * 10 + Number((match[2] || '0')[0] || 0);
  return amount <= MAX_AMOUNT ? amount : null;
}

/** مبلغ بدون مالیاتِ یک پرداخت که مالیات داخلش است. */
export function netOfVat(total, vatPercent = VAT_PERCENT) {
  return Math.round((total * 100) / (100 + vatPercent));
}

export function computeRow(row, vatPercent = VAT_PERCENT) {
  const amount = row.unitPrice * row.months - row.discount;
  const vat = Math.round((amount * vatPercent) / 100);
  return { amount, vat, total: amount + vat };
}

function monthsBetween(from, to) {
  if (!from || !to) return null;
  const days = Math.round((to - from) / 86400000);
  const months = Math.round(days / 30.4375);
  // دوره‌ای که ماه کامل نیست را حدس نمی‌زنیم
  return months >= 1 && Math.abs(days - months * 30.4375) <= Math.max(2, months / 2) ? months : null;
}

/** خواندن CSV پرداخت‌ها. خطای فایل → errors، و هر مشکل یک ردیف بعداً با rowIssues نشان داده می‌شود. */
export function parsePayments(text, vatPercent = VAT_PERCENT) {
  const { headers, records } = parseCsv(text);
  const missing = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) return { rows: [], errors: [`این ستون‌ها در فایل نیست: ${missing.join('، ')}`] };
  if (!records.length) return { rows: [], errors: ['فایل هیچ تراکنشی ندارد.'] };

  const errors = [];
  const seen = new Set();
  const rows = records.map((record, index) => {
    const line = `ردیف ${index + 2}`;
    const kind = clean(record.account_type).toLowerCase();
    const cost = tomanToRial(record.cost);
    const paid = tomanToRial(record.paid_amount);
    const paidAt = parseSourceDate(clean(record.paid_at));
    const invoiceId = clean(record.invoice_id);
    if (!KINDS[kind]) errors.push(`${line}: نوع حساب باید legal یا natural باشد.`);
    if (!cost || !paid) errors.push(`${line}: مبلغ پلن یا مبلغ پرداختی معتبر نیست.`);
    if (!paidAt) errors.push(`${line}: تاریخ پرداخت معتبر نیست.`);
    if (!invoiceId) errors.push(`${line}: شماره‌ی فاکتور ندارد.`);
    else if (seen.has(invoiceId)) errors.push(`${line}: شماره‌ی فاکتور ${invoiceId} تکراری است.`);
    seen.add(invoiceId);

    const months = monthsBetween(parseSourceDate(clean(record.from_date)), parseSourceDate(clean(record.to_date)));
    const divisible = months && cost % months === 0;
    const unitPrice = divisible ? cost / months : cost;
    return {
      section: kind,
      kind,
      sourceInvoiceId: invoiceId,
      buyerName: clean(record.company),
      nationalId: digitsOnly(kind === 'legal' ? record.national_identity || record.financial_code : record.national_number),
      postalCode: digitsOnly(record.postalcode),
      projectCode: clean(record.client_id),
      planName: divisible ? PLAN_BY_MONTHLY_PRICE[unitPrice] || '' : '',
      unitPrice,
      months: divisible ? months : 1,
      // کسری پرداخت (بستانکاری مشتری) در فاکتور رسمی به شکل تخفیف می‌آید
      discount: cost - netOfVat(paid, vatPercent),
      collectedVia: ONLINE,
      paidAmount: paid,
      paidAt,
    };
  });
  return errors.length ? { rows: [], errors: errors.slice(0, 20) } : { rows, errors: [] };
}

export function inMonth(date, { year, month }) {
  const day = date && isoToJalaali(getTehranGregorianDateString(date));
  return Boolean(day) && day.jy === year && day.jm === month;
}

/** errors جلوی نهایی‌شدن ماه را می‌گیرند؛ warnings باید یک نفر ببیند و تأیید کند. */
export function rowIssues(row, batch) {
  const errors = [];
  const warnings = [];
  const { amount, total } = computeRow(row, batch.vatPercent);
  if (!row.planName) errors.push('پلن مشخص نیست');
  if (row.discount < 0) errors.push('پرداختی بیشتر از قیمت پلن است');
  if (amount <= 0) errors.push('مبلغ فاکتور صفر یا منفی است');
  // اختلاف یک ریالی فقط از گرد کردن مالیات است
  if (row.paidAmount != null && Math.abs(row.paidAmount - total) > 1) errors.push('مبلغ کل با پرداختی یکی نیست');
  if (row.kind === 'legal') {
    if (!row.buyerName) errors.push('نام شرکت ندارد');
    if (!/^\d{11}$/.test(row.nationalId)) errors.push('شناسه‌ی ملی باید ۱۱ رقم باشد');
  } else {
    if (!/^\d{10}$/.test(row.nationalId)) errors.push('کد ملی باید ۱۰ رقم باشد');
    if (!/^\d{10}$/.test(row.postalCode)) errors.push('کد پستی باید ۱۰ رقم باشد');
    if (row.buyerName) warnings.push('حساب حقیقی است ولی نام شرکت دارد');
  }
  if (row.paidAt && !inMonth(new Date(row.paidAt), batch)) warnings.push('تاریخ پرداخت در این ماه نیست');
  return { errors, warnings };
}

export function needsReview(row, batch) {
  const { errors, warnings } = rowIssues(row, batch);
  return errors.length > 0 || (warnings.length > 0 && !row.reviewed);
}

const sectionOrder = Object.keys(SECTIONS);
export function sortRows(rows) {
  return [...rows].sort((a, b) => sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section) || a.position - b.position);
}

export function batchTotals(rows, vatPercent = VAT_PERCENT) {
  const sum = { count: rows.length, discount: 0, amount: 0, vat: 0, total: 0 };
  for (const row of rows) {
    const { amount, vat, total } = computeRow(row, vatPercent);
    sum.discount += row.discount;
    sum.amount += amount;
    sum.vat += vat;
    sum.total += total;
  }
  return sum;
}

/** ورودی فرم فاکتور؛ مبلغ‌ها ریال. partial برای ویرایش است. */
export function parseRowInput(body) {
  const text = (value, max) => clean(value).replace(/\s+/g, ' ').slice(0, max);
  const errors = [];
  const kind = body?.kind;
  const unitPrice = parseRial(body?.unitPrice);
  const months = parseRial(body?.months);
  const discount = parseRial(body?.discount || 0);
  if (!KINDS[kind]) errors.push('نوع خریدار را انتخاب کنید.');
  if (!unitPrice) errors.push('مبلغ واحد را به ریال و بزرگ‌تر از صفر وارد کنید.');
  if (!months || months > 60) errors.push('مدت باید بین ۱ تا ۶۰ ماه باشد.');
  if (discount == null) errors.push('تخفیف باید عدد ریالی باشد.');
  else if (unitPrice && months && discount >= unitPrice * months) errors.push('تخفیف باید کمتر از مبلغ فاکتور باشد.');
  const data = {
    kind,
    buyerName: text(body?.buyerName, 200),
    nationalId: digitsOnly(body?.nationalId).slice(0, 20),
    postalCode: digitsOnly(body?.postalCode).slice(0, 20),
    projectCode: text(body?.projectCode, 40),
    planName: text(body?.planName, 100),
    collectedVia: text(body?.collectedVia, 60),
    unitPrice, months, discount,
  };
  if (!data.planName) errors.push('پلن یا شرح خدمت را بنویسید.');
  if (kind === 'legal' && !data.buyerName) errors.push('نام شرکت را بنویسید.');
  return { data, errors };
}

// ترتیب ستون‌های شیت «فاکتورهای ماه». خروجی سرستون ندارد چون زیر فاکتورهای دستیِ همان شیت چسبانده می‌شود
const EXPORT_COLUMNS = [
  { width: 7, style: 'index' }, // ردیف
  { width: 42 }, // نام شرکت / کدپستی
  { width: 17 }, // شناسه / کدملی
  { width: 12 }, // کد پروژه
  { width: 16 }, // پلن
  { width: 17, style: 'money' }, // مبلغ واحد
  { width: 11, style: 'number' }, // مدت (ماه)
  { width: 16, style: 'money' }, // تخفیف
  { width: 14 }, // وصول مبلغ
  { width: 20, style: 'number' }, // سریال داخلی فاکتور
  { width: 18, style: 'total' }, // مبلغ
  { width: 18, style: 'total' }, // مبلغ ارزش افزوده
  { width: 18, style: 'total' }, // مبلغ کل
];

/** فقط فاکتورهای آنلاین؛ دستی‌ها از قبل در شیت هستند. firstRow شماره‌ی «ردیف» اولین سطر است. */
export function exportRows(rows, vatPercent = VAT_PERCENT, firstRow = 1) {
  return sortRows(rows).filter((row) => row.section !== 'manual').map((row, index) => {
    const { amount, vat, total } = computeRow(row, vatPercent);
    return [
      firstRow + index, row.kind === 'legal' ? row.buyerName : row.postalCode, row.nationalId, row.projectCode, row.planName,
      row.unitPrice, row.months, row.discount, row.collectedVia, row.serial ?? '', amount, vat, total,
    ];
  });
}

// متنی که با این نویسه‌ها شروع شود در شیت و اکسل فرمول حساب می‌شود
const safeCell = (value) => {
  const text = String(value).replace(/[\t\r\n]+/g, ' ');
  return typeof value === 'string' && /^[=+\-@]/.test(text) ? `'${text}` : text;
};

export function toXlsx(rows, batch, firstRow) {
  return buildXlsx({ sheetName: `فاکتورهای ${monthLabel(batch)}`, columns: EXPORT_COLUMNS, rows: exportRows(rows, batch.vatPercent, firstRow) });
}

/** برای چسباندن در گوگل شیت؛ کد ملی با صفر اول با فرمول متنی می‌رود تا صفرش نیفتد. */
export function toSheet(rows, vatPercent, firstRow) {
  return exportRows(rows, vatPercent, firstRow)
    .map((line) => line.map((value) => (typeof value === 'string' && /^0\d+$/.test(value) ? `="${value}"` : safeCell(value))).join('\t'))
    .join('\n');
}
