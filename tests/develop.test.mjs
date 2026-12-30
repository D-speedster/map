import test from 'node:test';
import assert from 'node:assert/strict';
import check from '../scripts/check-develop.js';

const env = {
  DATABASE_URL: 'postgresql://map_admin_dev:fixture@localhost:5432/map_admin_dev?schema=public',
  NEXTAUTH_URL: 'https://panel-dev.example.org',
  NEXTAUTH_SECRET: 'x'.repeat(48),
};

test('تنظیمات سرور دولوپ فقط دیتابیس اختصاصی پنل را می‌پذیرد', () => {
  assert.doesNotThrow(() => check.validate(env));
  for (const url of [env.DATABASE_URL.replace('/map_admin_dev?', '/laravel?'),
    env.DATABASE_URL.replace('public', 'legacy'), env.DATABASE_URL.replace('map_admin_dev:', 'postgres:')]) {
    assert.throws(() => check.validate({ ...env, DATABASE_URL: url }));
  }
});

test('تنظیمات نمونه و آدرس‌های ناقص در استقرار پذیرفته نمی‌شوند', () => {
  for (const patch of [{ NEXTAUTH_SECRET: '' }, { NEXTAUTH_URL: 'http://localhost:3000' },
    { NEXTAUTH_URL: 'https://panel-dev.example.invalid' }, { MAP_IR_BASE_URL: 'http://example.org' }]) {
    assert.throws(() => check.validate({ ...env, ...patch }));
  }
});
