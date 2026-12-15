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
};

export function formatJalaliDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatJalaliDateTime(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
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
  return date.toISOString().slice(0, 10);
}

export function parseNullableDate(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return undefined; // نشانه فرمت نامعتبر
  }
  return date;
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
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return `${new Intl.NumberFormat('fa-IR').format(num)} تومان`;
}

export function serializeDecimal(value) {
  if (value === null || value === undefined) return null;
  return Number(value.toString());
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
