import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptManualInput } from '@/lib/manual-input';

function field(focused, autofill) {
  const input = { value: 'sample', ownerDocument: {}, matches: () => autofill };
  input.ownerDocument.activeElement = focused ? input : null;
  return input;
}

test('تغییر پس‌زمینه جست‌وجوی منو را فعال نمی‌کند', () => {
  const input = field(false, false);
  assert.equal(acceptManualInput(input, ''), false);
  assert.equal(input.value, '');
});

test('تکمیل خودکار حتی در فیلد فعال جایگزین مقدار دستی نمی‌شود', () => {
  const input = field(true, true);
  assert.equal(acceptManualInput(input, 'previous'), false);
  assert.equal(input.value, 'previous');
});

test('ورود و پاک کردن دستی در فیلد فعال مجاز است', () => {
  const input = field(true, false);
  assert.equal(acceptManualInput(input, ''), true);
  input.value = '';
  assert.equal(acceptManualInput(input, 'sample'), true);
  assert.equal(input.value, '');
});
