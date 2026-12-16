import { normalizeDigits, parseAmount, formatCurrency, parseNullableDate } from '@/lib/sales-utils';
import { getTehranGregorianDateString } from '@/lib/jalali';

export function normalizeCode(value) {
  return normalizeDigits(value.trim()).toUpperCase();
}

export function discountLabel(type, amount) {
  if (!amount) return '—';
  return type === 'percent' ? Number(amount).toLocaleString('fa-IR') + '٪' : formatCurrency(amount);
}

export function prepareDiscount(form, items, today = getTehranGregorianDateString()) {
  const code = normalizeCode(form.code);
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return { error: 'کد باید ۳ تا ۳۲ کاراکتر باشد. از حروف انگلیسی، عدد، خط تیره یا زیرخط استفاده کنید.' };
  }
  if (items.some((item) => item.code === code)) return { error: 'این کد قبلاً ثبت شده است.' };
  const amount = parseAmount(form.amount);
  if (!amount || (form.type === 'percent' && amount > 100)) {
    return { error: form.type === 'percent' ? 'درصد باید عدد صحیحی از ۱ تا ۱۰۰ باشد.' : 'مبلغ را به تومان و بیشتر از صفر وارد کنید.' };
  }
  if (form.expiry && (!parseNullableDate(form.expiry) || form.expiry < today)) {
    return { error: 'تاریخ انقضا را از امروز به بعد انتخاب کنید.' };
  }
  return { item: { code, type: form.type, amount, expiry: form.expiry, active: true } };
}
