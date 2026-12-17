import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlanChange,
  dailyUsage,
  daysLeft,
  sampleProjects,
  serviceBreakdown,
  upgradeOptions,
  usageSeries,
  withReserve,
} from '../src/app/(admin)/admin/projects/model.js';

const today = '2026-12-17';
const base = () => ({ ...sampleProjects(today).find((p) => p.code === 814), reserved: null });

test('تمدید رزرو بعد از پایان طرح فعلی شروع می‌شود', () => {
  const p = base();
  const next = applyPlanChange(p, { plan: p.plan, days: 30, timing: 'reserve' }, today);
  assert.equal(next.plan, p.plan);
  assert.equal(next.expiry, p.expiry);
  assert.equal(next.reserved.start > p.expiry, true);
  assert.equal(daysLeft({ expiry: next.reserved.expiry }, next.reserved.start), 29);
});

test('ارتقای فوری طرح فعال را عوض می‌کند و طرح رزرو را بعد از آن جابه‌جا می‌کند', () => {
  const p = { ...base(), reserved: { plan: 'پایه', start: '2027-03-10', expiry: '2027-04-08' } };
  const next = applyPlanChange(p, { plan: 'سازمانی', days: 90, timing: 'now' }, today);
  assert.equal(next.plan, 'سازمانی');
  assert.equal(daysLeft(next, today), 89);
  assert.equal(next.reserved.start > next.expiry, true);
  assert.equal(daysLeft({ expiry: next.reserved.expiry }, next.reserved.start), 29);
});

test('برای طرح منقضی رزرو ممکن نیست و ورودی نامعتبر رد می‌شود', () => {
  const p = { ...base(), expiry: '2026-12-01' };
  assert.throws(() => applyPlanChange(p, { plan: 'پایه', days: 30, timing: 'reserve' }, today));
  assert.throws(() => applyPlanChange(base(), { plan: 'نامعلوم', days: 30, timing: 'now' }, today));
  assert.throws(() => applyPlanChange(base(), { plan: 'پایه', days: 7, timing: 'now' }, today));
});

test('با پایان طرح فعال، طرح رزرو فعال می‌شود', () => {
  const p = { ...base(), expiry: '2026-12-10', reserved: { plan: 'سازمانی', start: '2026-12-11', expiry: '2027-12-10' } };
  const promoted = withReserve(p, today);
  assert.equal(promoted.plan, 'سازمانی');
  assert.equal(promoted.reserved, null);
  const plain = base();
  assert.equal(withReserve(plain, today), plain); // بدون رزرو: همان شیء
});

test('گزینه‌های ارتقاء فقط پلن‌های بالاتر هستند', () => {
  assert.deepEqual(upgradeOptions({ plan: 'پایه' }), ['حرفه‌ای', 'سازمانی']);
  assert.deepEqual(upgradeOptions({ plan: 'سازمانی' }), []);
});

test('مصرف نمایشی قطعی است و امروز همان مصرف ثبت‌شده است', () => {
  const p = base();
  assert.equal(dailyUsage(p, today, today), p.used);
  assert.equal(dailyUsage(p, '2026-12-01', today), dailyUsage(p, '2026-12-01', today));
  assert.equal(dailyUsage(p, '2027-01-01', today), 0);
  const series = usageSeries(p, '2026-12-01', '2027-01-30', today);
  assert.equal(series.length, 17); // آینده نمایش داده نمی‌شود
  const total = series.reduce((s, r) => s + r.value, 0);
  const services = serviceBreakdown(p, total);
  assert.ok(services.length >= 3);
  assert.ok(services.every((s, i) => i === 0 || services[i - 1].value >= s.value));
  assert.ok(Math.abs(services.reduce((s, r) => s + r.value, 0) - total) <= services.length);
});
