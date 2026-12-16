import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareDiscount, discountLabel } from '@/lib/discounts';

const form = { code: ' sale۲۰ ', type: 'percent', amount: '٢٠', expiry: '' };

test('کد تخفیف با حروف و ارقام متفاوت دوباره ثبت نمی‌شود', () => {
  const { item } = prepareDiscount(form, []);
  assert.equal(item.code, 'SALE20');
  assert.equal(discountLabel(item.type, item.amount), '۲۰٪');
  assert.ok(prepareDiscount({ ...form, code: 'SALE20' }, [item]).error);
  assert.ok(prepareDiscount({ ...form, code: 'a b' }, []).error);
});

test('محدوده درصد و مبلغ ثابت تخفیف', () => {
  for (const amount of ['0', '101', '-1', '1.5', '']) {
    assert.ok(prepareDiscount({ ...form, amount }, []).error);
  }
  assert.equal(prepareDiscount({ ...form, amount: '100' }, []).item.amount, 100);
  const fixed = prepareDiscount({ ...form, type: 'fixed', amount: '۵۰۰۰۰' }, []).item;
  assert.equal(fixed.amount, 50000);
  assert.match(discountLabel(fixed.type, fixed.amount), /تومان/);
});

test('کد در روز انقضا قابل ایجاد است و تاریخ گذشته پذیرفته نمی‌شود', () => {
  const dated = { ...form, expiry: '2026-12-16' };
  assert.ok(prepareDiscount(dated, [], '2026-12-16').item);
  assert.ok(prepareDiscount(dated, [], '2026-12-17').error);
});
