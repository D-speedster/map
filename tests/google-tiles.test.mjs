import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_TILE_LAYERS,
  isPngBuffer,
  validateAndBuildGoogleTileRequest,
} from '../src/lib/google-tiles-validation.js';
import { validateAndBuildTileRequest } from '../src/lib/tile-validation.js';

test('هر چهار لایه Google Maps Tiles با Endpoint دقیق ساخته می‌شوند', () => {
  const expected = {
    satellite: '/raster/xyz/1.0.0/google:s@EPSG:900913@png/12/2632/1613.png',
    'satellite-labels': '/raster/xyz/1.0.0/google:y@EPSG:900913@png/12/2632/1613.png',
    street: '/raster/xyz/1.0.0/google:p@EPSG:900913@png/12/2632/1613.png',
    'street-traffic': '/raster/xyz/1.0.0/google:p,traffic@EPSG:900913@png/12/2632/1613.png',
  };

  assert.equal(GOOGLE_TILE_LAYERS.length, 4);

  for (const layer of GOOGLE_TILE_LAYERS) {
    const res = validateAndBuildGoogleTileRequest({
      layerId: layer.id,
      z: 12,
      x: 2632,
      y: 1613,
    });
    assert.equal(res.isValid, true);
    assert.equal(res.resolvedPath, expected[layer.id]);
  }
});

test('اعتبارسنجی Zoom از 0 تا 20 و رد مقادیر خارج از بازه یا غیرصحیح', () => {
  for (let z = 0; z <= 20; z += 1) {
    const res = validateAndBuildGoogleTileRequest({
      layerId: 'street',
      z,
      x: 0,
      y: 0,
    });
    assert.equal(res.isValid, true, `Expected z=${z} to be valid`);
  }

  for (const badZ of [-1, 21, 1.5, '', null, 'abc', true]) {
    const res = validateAndBuildGoogleTileRequest({
      layerId: 'street',
      z: badZ,
      x: 0,
      y: 0,
    });
    assert.equal(res.isValid, false, `Expected z=${String(badZ)} to be invalid`);
  }
});

test('اعتبارسنجی X و Y متناسب با Zoom Level (0 <= x,y < 2^z)', () => {
  // z = 0 -> فقط 0 مجاز است
  assert.equal(
    validateAndBuildGoogleTileRequest({ layerId: 'satellite', z: 0, x: 0, y: 0 }).isValid,
    true
  );
  assert.equal(
    validateAndBuildGoogleTileRequest({ layerId: 'satellite', z: 0, x: 1, y: 0 }).isValid,
    false
  );

  // z = 12 -> max = 4096 -> 4095 مجاز، 4096 نامعتبر
  assert.equal(
    validateAndBuildGoogleTileRequest({ layerId: 'satellite', z: 12, x: 4095, y: 4095 }).isValid,
    true
  );
  assert.equal(
    validateAndBuildGoogleTileRequest({ layerId: 'satellite', z: 12, x: 4096, y: 0 }).isValid,
    false
  );
  assert.equal(
    validateAndBuildGoogleTileRequest({ layerId: 'satellite', z: 12, x: 0, y: -1 }).isValid,
    false
  );
});

test('تشخیص امضای باینری PNG در برابر داده‌های غیر PNG', () => {
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  assert.equal(isPngBuffer(validPng), true);

  const jsonBuffer = Buffer.from('{"error":"not found"}', 'utf8');
  assert.equal(isPngBuffer(jsonBuffer), false);

  const htmlBuffer = Buffer.from('<html>404</html>', 'utf8');
  assert.equal(isPngBuffer(htmlBuffer), false);

  assert.equal(isPngBuffer(Buffer.alloc(0)), false);
});

test('عدم افشای API Key در مسیر ساخته‌شده برای Map.ir', () => {
  const secretToken = 'SECRET_GTILE_KEY_777';
  const res = validateAndBuildGoogleTileRequest({
    layerId: 'street-traffic',
    z: 10,
    x: 500,
    y: 400,
  });
  assert.equal(res.isValid, true);
  assert.equal(res.resolvedPath.includes(secretToken), false);
  assert.equal(res.resolvedPath.includes('x-api-key'), false);
});

test('رگرسیون سرویس Tile فعلی (tile-validation)', () => {
  const tileRes = validateAndBuildTileRequest({
    methodId: 'raster-tms',
    z: 12,
    x: 2632,
    y: 1613,
  });
  assert.equal(tileRes.isValid, true);
});
