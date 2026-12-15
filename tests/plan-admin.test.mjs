import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePlanInput } from '../src/lib/plan-admin.js';

test('اعتبارسنجی فیلدهای پلن', () => {
  assert.deepEqual(parsePlanInput({ name: '  طلایی ', price: '1000', durationDays: '' }).data, {
    name: 'طلایی',
    price: 1000,
    durationDays: null,
  });
  assert.ok(parsePlanInput({ name: '' }).errors.length);
  assert.ok(parsePlanInput({ name: 'x', durationDays: '1.5' }).errors.length);
  assert.ok(parsePlanInput({ name: 'x', price: '-1' }).errors.length);
  // در ویرایش جزئی، نام لازم نیست
  assert.deepEqual(parsePlanInput({ isActive: false }, { partial: true }), { data: { isActive: false }, errors: [] });
  assert.ok(parsePlanInput({ isActive: 'no' }, { partial: true }).errors.length);
});
