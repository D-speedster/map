import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccess, canManageRole } from '@/lib/access';
import { parsePlanInput } from '@/lib/plan-admin';
import { getJalaaliMonthUtcRange, getTehranJalaaliFromDate } from '@/lib/jalali';
import {
  parseAmount, sumPayments, serializePayment, formatCurrency,
  parseNullableDate, toDateInputValue, parseProjectCode, customerSearchWhere,
} from '@/lib/sales-utils';

test('دسترسی خواندن مجوز تغییر نمی‌دهد و مجوز ماژول‌ها مستقل است', () => {
  for (const module of ['sales', 'users']) {
    const user = { id: '1', permissions: [module + ':read'] };
    assert.equal(canAccess(user, module), true);
    assert.equal(canAccess(user, module, 'write'), false);
    assert.equal(canAccess(user, module === 'sales' ? 'users' : 'sales'), false);
    user.permissions = [module + ':write'];
    assert.equal(canAccess(user, module), true);
    assert.equal(canAccess(user, module, 'write'), true);
    assert.equal(canAccess(null, module), false);
    assert.equal(canAccess({ id: '2', role: 'Administrator' }, module, 'write'), true);
  }
});

test('مدیر محدود فقط نقش‌هایی در محدوده مجوزهای خودش را مدیریت می‌کند', () => {
  const actor = { id: '1', permissions: ['users:write', 'sales:read'] };
  const role = { name: 'Viewer', permissions: [{ permission: { name: 'sales:read' } }] };
  assert.equal(canManageRole(actor, role), true);
  assert.equal(canManageRole(actor, { ...role, name: 'Administrator' }), false);
  role.permissions.push({ permission: { name: 'sales:write' } });
  assert.equal(canManageRole(actor, role), false);
});

test('کد پروژه با ارقام فارسی و عربی و محدودیت عدد صحیح دیتابیس', () => {
  assert.equal(parseProjectCode(' ۱۲٣ '), 123);
  assert.equal(parseProjectCode(''), null);
  assert.equal(parseProjectCode(-2147483648), -2147483648);
  assert.equal(parseProjectCode(2147483647), 2147483647);
  for (const value of [-2147483649, 2147483648, '1e3', true, [1]]) {
    assert.equal(parseProjectCode(value), undefined);
  }
  assert.ok(parsePlanInput({ name: 'x', durationDays: 2147483648 }).errors.length);
});

test('مبلغ خالی، اعشاری یا خارج از دقت دیتابیس رد می‌شود', () => {
  for (const value of [null, '', ' ', false, [], -1, 0.1, '1.2', 2 ** 53, '1000000000000000000']) {
    assert.equal(parseAmount(value), undefined);
  }
  assert.equal(parseAmount('۰'), 0);
  assert.equal(parseAmount('۵۰٠'), 500);
  assert.ok(parsePlanInput({ name: 'x', price: 1.1 }).errors.length);
});

test('حفظ دقت مبلغ و جمع پرداخت‌های بزرگ در خروجی JSON', () => {
  const amount = '999999999999999999';
  assert.equal(parseAmount(amount), amount);
  const payment = serializePayment({ amount: BigInt(amount), status: 'paid' });
  assert.equal(payment.amount, amount);
  const list = [payment, { status: 'paid', amount: 2 }, { status: 'pending', amount: 3 }];
  assert.equal(sumPayments(list, 'paid'), '1000000000000000001');
  assert.equal(sumPayments(list, 'pending'), 3);
  assert.match(formatCurrency(amount), /۹۹۹ تومان$/);
});

test('تاریخ نامعتبر به روز بعد منتقل نمی‌شود و نیمه‌شب تهران در فرم ثابت می‌ماند', () => {
  for (const value of ['2025-02-29', '2024-04-31', '2024-01-01T10:00+05:60', true, []]) {
    assert.equal(parseNullableDate(value), undefined);
  }
  assert.equal(parseNullableDate(''), null);
  const midnight = parseNullableDate('2026-03-21');
  assert.equal(midnight.toISOString(), '2026-03-20T20:30:00.000Z');
  assert.equal(toDateInputValue(midnight), '2026-03-21');
  assert.equal(getTehranJalaaliFromDate(midnight).jd, 1);
});

test('مرز ماه شمسی در دوره ساعت تابستانی و پس از آن', () => {
  for (const [year, hour] of [[1400, 19], [1405, 20]]) {
    const { startUtc, endUtc } = getJalaaliMonthUtcRange(year, 4);
    assert.equal(startUtc.getUTCHours(), hour);
    assert.equal(getTehranJalaaliFromDate(new Date(+startUtc - 1)).jm, 3);
    assert.equal(getTehranJalaaliFromDate(startUtc).jm, 4);
    assert.equal(getTehranJalaaliFromDate(endUtc).jm, 4);
    assert.equal(getTehranJalaaliFromDate(new Date(+endUtc + 1)).jm, 5);
  }
});

test('جست‌وجوی کد پروژه مستقل از نام کاربر است و ارقام فارسی را می‌پذیرد', () => {
  assert.deepEqual(customerSearchWhere(' ۱۲٣ ', 'projectCode'), { OR: [{ projectCode: 123 }] });
  assert.deepEqual(customerSearchWhere('0', 'projectCode'), { OR: [{ projectCode: 0 }] });
  assert.deepEqual(customerSearchWhere('شرکت', 'projectCode'), { OR: [] });
  assert.deepEqual(customerSearchWhere('   ', 'projectCode'), {});
});

test('معیار نام فقط نام را می‌سنجد و حالت پیش‌فرض کد را هم می‌سنجد', () => {
  const name = { name: { contains: '123', mode: 'insensitive' } };
  assert.deepEqual(customerSearchWhere('123', 'name'), { OR: [name] });
  assert.deepEqual(customerSearchWhere('123'), { OR: [name, { projectCode: 123 }] });
});
