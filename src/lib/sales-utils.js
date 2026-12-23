import { parseSourceDate, TEHRAN_TZ } from '@/lib/dates';
import { getTehranGregorianDateString } from '@/lib/jalali';

/**
 * توابع و ثابت‌های مشترک ماژول مدیریت فروش و مشتریان
 */

export const SUBSCRIPTION_STATUS_META = {
  active: { label: 'فعال', variant: 'success' },
  expired: { label: 'منقضی‌شده', variant: 'danger' },
  superseded: { label: 'جایگزین‌شده', variant: 'default' },
  cancelled: { label: 'لغوشده', variant: 'warning' },
};

export const PAYMENT_STATUS_META = {
  paid: { label: 'پرداخت‌شده', variant: 'success' },
  pending: { label: 'در انتظار پرداخت', variant: 'warning' },
  cancelled: { label: 'لغوشده', variant: 'danger' },
  refunded: { label: 'مستردشده', variant: 'info' },
};

export const PAYMENT_METHODS = [
  'کارت به کارت',
  'درگاه آنلاین',
  'واریز بانکی',
  'چک',
  'نقدی',
  'سایر',
];

export const ACTIVITY_ACTION_META = {
  customer_created: { label: 'ایجاد مشتری', variant: 'success' },
  customer_updated: { label: 'ویرایش اطلاعات مشتری', variant: 'info' },
  plan_changed: { label: 'تغییر پلن', variant: 'primary' },
  subscription_created: { label: 'ثبت اشتراک', variant: 'success' },
  subscription_renewed: { label: 'تمدید اشتراک', variant: 'success' },
  subscription_dates_updated: { label: 'تغییر تاریخ اشتراک', variant: 'warning' },
  payment_created: { label: 'ثبت پرداخت', variant: 'primary' },
  payment_updated: { label: 'ویرایش پرداخت', variant: 'info' },
  note_added: { label: 'ثبت یادداشت', variant: 'default' },
  bulk_imported: { label: 'ورود گروهی', variant: 'info' },
  mapir_sync: { label: 'همگام‌سازی با Map.ir', variant: 'info' },
  ticket_created: { label: 'ثبت تیکت پشتیبانی', variant: 'warning' },
};

export function formatJalaliDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** «چهارشنبه ۲ دی ۱۴۰۵»؛ dateStyle: 'full' ترتیب و ویرگول را غیرفارسی می‌چیند. */
export function formatFullJalaliDate(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: TEHRAN_TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

export function formatJalaliDateTime(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDateInputValue(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return getTehranGregorianDateString(date);
}

export function parseNullableDate(value) {
  if (value == null) return null;
  if (typeof value !== 'string') return undefined;
  return parseSourceDate(value);
}

export function normalizeDigits(value) {
  return value.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15));
}

/** عدد صحیح ۳۲ بیتی (با پشتیبانی ارقام فارسی/عربی). خالی → null، نامعتبر → undefined */
export function parseInt32(value) {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const raw = normalizeDigits(String(value).trim());
  if (!/^-?\d+$/.test(raw)) return undefined;
  const n = Number(raw);
  return n >= -2147483648 && n <= 2147483647 ? n : undefined;
}

export const parseProjectCode = parseInt32;

// An empty OR matches no customers, including invalid project codes.
export function customerSearchWhere(value, field = 'all') {
  const raw = value.trim();
  if (!raw) return {};
  const normalized = normalizeDigits(raw);
  const conditions = [];
  if (field === 'all' || field === 'name') {
    for (const name of new Set([raw, normalized])) {
      conditions.push({ name: { contains: name, mode: 'insensitive' } });
    }
  }
  if (field === 'all' || field === 'projectCode') {
    const projectCode = parseProjectCode(normalized);
    if (projectCode != null) conditions.push({ projectCode });
  }
  return { OR: conditions };
}

// Decimal(18,0) can exceed JavaScript's safe integer range.
export function parseAmount(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const raw = normalizeDigits(value.trim());
  if (!/^\d{1,18}$/.test(raw)) return undefined;
  return serializeDecimal(raw);
}

export function sumPayments(payments, status) {
  const total = payments.reduce((sum, p) => p.status === status ? sum + BigInt(p.amount) : sum, BigInt(0));
  return serializeDecimal(total);
}

export function computeDurationDays(startDate, endDate) {
  if (!startDate || !endDate) return null;
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffMs = end.getTime() - start.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return '—';
  if (!/^\d+$/.test(String(amount))) return '—';
  return `${new Intl.NumberFormat('fa-IR').format(BigInt(amount))} تومان`;
}

export function serializeDecimal(value) {
  if (value === null || value === undefined) return null;
  const n = Number(value.toString());
  return Number.isSafeInteger(n) ? n : value.toString();
}

export function serializePlan(plan) {
  if (!plan) return null;
  return {
    ...plan,
    price: serializeDecimal(plan.price),
  };
}

export function serializeSubscription(sub) {
  if (!sub) return null;
  return {
    ...sub,
    plan: sub.plan ? serializePlan(sub.plan) : null,
  };
}

export function serializePayment(payment) {
  if (!payment) return null;
  return {
    ...payment,
    amount: serializeDecimal(payment.amount),
  };
}
