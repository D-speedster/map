import test from 'node:test';
import assert from 'node:assert/strict';
import { reportPeriod, buildBars } from '@/lib/dashboard';

test('بازه گزارش با نیمه‌شب تهران شروع می‌شود و هر ثبت فقط یک بار شمارش می‌شود', () => {
  const period = reportPeriod(7, new Date('2026-03-21T20:29:00Z'));
  assert.equal(period.today.toISOString(), '2026-03-20T20:30:00.000Z');
  assert.equal(period.nextWeek.toISOString(), '2026-03-27T20:30:00.000Z');
  const bars = buildBars(7, period, [{createdAt: period.start}, {createdAt: period.tomorrow}], [{createdAt: period.now}]);
  assert.equal(bars.length, 7);
  assert.equal(bars[0].customers, 1);
  assert.equal(bars[6].subscriptions, 1);
  assert.equal(bars.reduce((sum, b) => sum + b.customers + b.subscriptions, 0), 2);
});

test('گزارش امروز ۱۲ بازه دو ساعته دارد', () => {
  const period = reportPeriod(1, new Date('2026-03-21T20:30:00Z'));
  const bars = buildBars(1, period, [], [{createdAt: period.now}]);
  assert.equal(bars.length, 12);
  assert.equal(bars[0].subscriptions, 1);
});
