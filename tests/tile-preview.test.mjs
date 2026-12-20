import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { gridsetFallback, tileServiceError, vectorPreview } from '@/lib/tile-preview';
import { tehranSample, tileLocation, validateAndBuildTileRequest } from '@/lib/tile-validation';

const tile = Buffer.from('1a400a146d617069722d77617465725f706f6c79676f6e73121908df01120200001803220e0919191ab4400000b440b340000f1a03464944220330bc032880207802', 'hex');

test('کاشی آب با فرمت خام و فشرده یک چندضلعی تمام‌صفحه دارد', () => {
  for (const bytes of [tile, gzipSync(tile)]) {
    const preview = vectorPreview(bytes);
    assert.equal(preview.truncated, false);
    assert.equal(preview.layers.length, 1);
    const [layer] = preview.layers;
    assert.equal(layer.name, 'mapir-water_polygons');
    assert.equal(layer.count, 1);
    assert.equal(layer.polygons, 'M-13 -13L4109 -13L4109 4109L-13 4109L-13 -13Z');
  }
});

test('پاسخ خالی یا خراب پیش‌نمایش برداری ندارد', () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from([31, 139]), Buffer.from('not a tile')]) {
    assert.equal(vectorPreview(bytes), null);
  }
});

test('تغییر شناسه فقط هنگام رد صریح شبکه و فقط یک بار انجام می‌شود', () => {
  const error = Buffer.from('Unsupported gridset: EPSG:3857');
  for (const methodId of ['raster-tms', 'raster-xyz', 'vector-tms', 'raster-wms']) {
    const { resolvedPath } = validateAndBuildTileRequest({ methodId, z: 12, x: 2632, y: 1612, bbox: '1,2,3,4' });
    const retry = gridsetFallback(resolvedPath, error);
    assert.equal(retry, resolvedPath.replace('3857', '900913'));
    assert.equal(gridsetFallback(retry, error), null);
    assert.equal(gridsetFallback(resolvedPath, tile), null);
    assert.equal(gridsetFallback(resolvedPath, Buffer.from('Unauthorized')), null);
  }
});

test('مسیر XYZ تهران بدون اسلش انتهایی و با ردیف صحیح ساخته می‌شود', () => {
  const { resolvedPath } = validateAndBuildTileRequest({ methodId: 'raster-xyz', ...tehranSample('raster-xyz') });
  assert.equal(resolvedPath, '/shiveh/xyz/1.0.0/Shiveh:Shiveh@EPSG:3857@png/12/2632/1612.png');
  assert.equal(tehranSample('raster-tms').y, '2483');
});

test('خطای ارتباط GeoServer و رد مسیر از دادهٔ کاشی تفکیک می‌شوند', () => {
  const detail = '400: Problem communicating with GeoServer';
  const page = Buffer.from('<html><head><title>GWC Error</title></head><body><h4>' + detail + '</h4></body></html>');
  assert.equal(tileServiceError(page).detail, detail);
  const mismatch = "Mismatch uri '/1.0.0/Shiveh:Shiveh@EPSG:3857@jpeg/12/2632/2483.jpeg/'!";
  assert.equal(tileServiceError(Buffer.from(mismatch)).detail, mismatch);
  assert.equal(tileServiceError(tile), null);
  assert.equal(tileServiceError(Buffer.from('{"status":400}')), null);
});

test('مرکز تهران در هر دو روش یکسان است و جابه‌جایی ردیف نیمکره را عوض می‌کند', () => {
  const xyz = tileLocation({ methodId: 'raster-xyz', ...tehranSample('raster-xyz') });
  const tms = tileLocation({ methodId: 'raster-tms', ...tehranSample('raster-tms') });
  assert.equal(xyz.lat, tms.lat);
  assert.equal(xyz.lon, tms.lon);
  assert.equal(xyz.lat.toFixed(4), '35.7108');
  assert.equal(xyz.lon.toFixed(4), '51.3721');
  assert.equal(xyz.oppositeY, tms.y);
  const wrong = tileLocation({ methodId: 'raster-xyz', ...tehranSample('raster-tms') });
  assert.equal(wrong.lat, -xyz.lat);
  assert.equal(wrong.oppositeY, xyz.y);
  assert.equal(tileLocation({ methodId: 'vector-mobile', ...tehranSample('raster-xyz') }), null);
  assert.equal(tileLocation({ methodId: 'raster-tms', z: '', x: '', y: '' }), null);
});
