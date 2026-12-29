import { normalizeDigits, parseAmount, formatCurrency, parseNullableDate, serializeDecimal } from '@/lib/sales-utils';
import { getTehranGregorianDateString } from '@/lib/jalali';

export const AUDIENCES = { personal: 'شخصی', campaign: 'کمپینی' };

/** کدهای قدیمی نوع ندارند و برای همه بوده‌اند. */
export const audienceOf = (item) => (item.audience === 'personal' ? 'personal' : 'campaign');

/** مبلغ تخفیف (تومان) روی یک قیمت؛ از سقف کد و از خود قیمت بیشتر نمی‌شود. */
export function discountFor({ type, amount, maxDiscount }, price) {
  const raw = type === 'percent' ? Math.floor((price * amount) / 100) : amount;
  return Math.min(raw, maxDiscount || Infinity, price);
}

export function normalizeCode(value) {
  return normalizeDigits(value.trim()).toUpperCase();
}

export function discountLabel(type, amount) {
  if (!amount) return '—';
  return type === 'percent' ? Number(amount).toLocaleString('fa-IR') + '٪' : formatCurrency(amount);
}

/**
 * ورودی فرم → داده‌ی جدول DiscountCode، یا error. مشترک بین مرورگر و سرور.
 * legacy برای کدهایی است که قبلاً در مرورگر ذخیره شده‌اند: سقف نداشتن و انقضای گذشته در آن‌ها مجاز است.
 */
export function prepareDiscount(form, { today = getTehranGregorianDateString(), legacy = false } = {}) {
  const code = normalizeCode(String(form?.code ?? ''));
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return { error: 'کد باید ۳ تا ۳۲ کاراکتر باشد. از حروف انگلیسی، عدد، خط تیره یا زیرخط استفاده کنید.' };
  }
  if (!['percent', 'fixed'].includes(form.type)) return { error: 'نوع تخفیف معتبر نیست.' };
  const amount = parseAmount(form.amount);
  if (!amount || (form.type === 'percent' && amount > 100)) {
    return { error: form.type === 'percent' ? 'درصد باید عدد صحیحی از ۱ تا ۱۰۰ باشد.' : 'مبلغ را به تومان و بیشتر از صفر وارد کنید.' };
  }
  const audience = audienceOf(form);
  let maxDiscount = null;
  if (form.type === 'percent') {
    const hasCap = Boolean(String(form.maxDiscount ?? '').trim());
    maxDiscount = hasCap ? parseAmount(form.maxDiscount) : null;
    if (hasCap && !maxDiscount) return { error: 'سقف تخفیف را به تومان و بیشتر از صفر وارد کنید.' };
    if (!hasCap && !legacy && audience === 'campaign') return { error: 'برای کد کمپینی درصدی، سقف تخفیف را وارد کنید.' };
  }
  const customerId = audience === 'personal' ? form.customer?.id : null;
  if (audience === 'personal' && (typeof customerId !== 'string' || !customerId)) return { error: 'مشتری این کد را انتخاب کنید.' };
  const expiry = form.expiry || null;
  if (expiry && (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !parseNullableDate(expiry) || (!legacy && expiry < today))) {
    return { error: 'تاریخ انقضا را از امروز به بعد انتخاب کنید.' };
  }
  return {
    data: {
      code, audience, customerId, type: form.type, amount, maxDiscount,
      expiry: expiry && new Date(expiry + 'T00:00:00Z'),
      active: !legacy || form.active !== false,
    },
  };
}

/** ردیف دیتابیس → چیزی که صفحه نشان می‌دهد */
export function serializeDiscount({ id, code, audience, customer, type, amount, maxDiscount, expiry, active }) {
  return {
    id, code, audience, type, active,
    customer: customer ? { name: customer.name, projectCode: customer.projectCode } : null,
    amount: serializeDecimal(amount),
    maxDiscount: serializeDecimal(maxDiscount),
    expiry: expiry ? expiry.toISOString().slice(0, 10) : '',
  };
}
