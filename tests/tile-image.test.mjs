import test from 'node:test';
import assert from 'node:assert/strict';
import { getTileImagePayload } from '@/lib/tile-image';

const png = Buffer.from(
  '89504e470d0a1a0a0000000d494844520000010000000100010300000066bc3a25' +
  '00000003504c544553bbe51ed1ccb70000001f4944415468deedc1010d000000' +
  'c2a0f74f6d0e37a00000000000000000be0d210000017f199ca70000000049454e44ae426082',
  'hex'
);

test('تصویر کاشی با هدر عمومی یا اشتباه بدون تغییر بایت‌ها نمایش داده می‌شود', () => {
  for (const header of ['', 'application/octet-stream', 'application/x-protobuf', 'image/jpeg']) {
    const image = getTileImagePayload(png, header);
    assert.equal(image.responseKind, 'image');
    assert.equal(image.contentType, 'image/png');
    assert.deepEqual(Buffer.from(image.base64Data, 'base64'), png);
  }
});

test('تشخیص JPEG و حفظ مسیر پاسخ‌های برداری و متنی', () => {
  const jpeg = Buffer.from('ffd8ffe0', 'hex');
  assert.equal(getTileImagePayload(jpeg, 'application/octet-stream').contentType, 'image/jpeg');
  assert.equal(getTileImagePayload(Buffer.from('1a030a0178', 'hex'), 'application/octet-stream'), null);
  assert.equal(getTileImagePayload(png.subarray(0, 7), ''), null);
  assert.equal(getTileImagePayload(Buffer.from('{}'), 'application/json'), null);
});
