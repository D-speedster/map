import test from 'node:test';
import assert from 'node:assert/strict';
import { audienceOf, discountFor, prepareDiscount, discountLabel, serializeDiscount } from '@/lib/discounts';

const form = { code: ' sale۲۰ ', type: 'percent', amount: '٢٠', maxDiscount: '500000', expiry: '' };

test('کد تخفیف با حروف و ارقام متفاوت یکسان می‌شود', () => {
  const { data: item } = prepareDiscount(form);
  assert.equal(item.code, 'SALE20');
  assert.equal(discountLabel(item.type, item.amount), '۲۰٪');
  assert.ok(prepareDiscount({ ...form, code: '' }).error);
  assert.ok(prepareDiscount({ ...form, code: 'a b' }).error);
});

test('محدوده درصد و مبلغ ثابت تخفیف', () => {
  for (const amount of ['0', '101', '-1', '1.5', '']) {
    assert.ok(prepareDiscount({ ...form, amount }).error);
  }
  assert.equal(prepareDiscount({ ...form, amount: '100' }).data.amount, 100);
  const fixed = prepareDiscount({ ...form, type: 'fixed', amount: '۵۰۰۰۰' }).data;
  assert.equal(fixed.amount, 50000);
  assert.match(discountLabel(fixed.type, fixed.amount), /تومان/);
});

test('کد در روز انقضا قابل ایجاد است و تاریخ گذشته پذیرفته نمی‌شود', () => {
  const dated = { ...form, expiry: '2026-12-16' };
  assert.ok(prepareDiscount(dated, { today: '2026-12-16' }).data);
  assert.ok(prepareDiscount(dated, { today: '2026-12-17' }).error);
});

test('سقف تخفیف جلوی تخفیف زیاد روی اشتراک گران را می‌گیرد', () => {
  const code = { type: 'percent', amount: 20 };
  assert.equal(discountFor(code, 10000000), 2000000);
  assert.equal(discountFor({ ...code, maxDiscount: 500000 }, 10000000), 500000);
  assert.equal(discountFor({ ...code, maxDiscount: 500000 }, 1800000), 360000);
  assert.equal(discountFor({ type: 'fixed', amount: 50000 }, 30000), 30000);
});

test('کد کمپینی درصدی بدون سقف و کد شخصی بدون مشتری ساخته نمی‌شود', () => {
  const campaign = { ...form, maxDiscount: '', audience: 'campaign' };
  assert.ok(prepareDiscount(campaign).error);
  assert.ok(prepareDiscount({ ...campaign, maxDiscount: '0' }).error);
  assert.equal(prepareDiscount({ ...campaign, maxDiscount: '۵۰۰۰۰۰' }).data.maxDiscount, 500000);
  assert.ok(prepareDiscount({ ...campaign, type: 'fixed' }).data);

  const personal = { ...form, maxDiscount: '', audience: 'personal' };
  assert.ok(prepareDiscount(personal).error);
  const { data: item } = prepareDiscount({ ...personal, customer: { id: 'c1', name: 'شرکت نمونه', projectCode: 12, isArchived: false } });
  assert.equal(item.customerId, 'c1');
  assert.equal(item.maxDiscount, null);
});

test('کدهای قدیمی بدون نوع، کمپینی حساب می‌شوند', () => {
  assert.equal(audienceOf({ code: 'OLD' }), 'campaign');
});

test('انتقال کدهای قدیمی مرورگر: بدون سقف، منقضی و غیرفعال هم حفظ می‌شود', () => {
  const old = { code: 'OLD10', type: 'percent', amount: 10, expiry: '2025-01-01', active: false };
  assert.ok(prepareDiscount(old).error);
  const { data } = prepareDiscount(old, { legacy: true });
  assert.equal(data.audience, 'campaign');
  assert.equal(data.active, false);
  assert.equal(serializeDiscount({ id: '1', ...data }).expiry, '2025-01-01');
  for (const bad of [null, {}, { ...old, type: 'x' }, { ...old, expiry: 'فردا' }]) assert.ok(prepareDiscount(bad, { legacy: true }).error);
});
