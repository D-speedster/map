/**
 * قوانین و اعتبارسنجی مشترک سرویس Google Maps Tiles (کلاینت و سرور)
 * متد رسمی: GET
 * خروجی: تصویر باینری PNG (256×256)
 */

export const GOOGLE_TILE_LAYERS = [
  {
    id: 'satellite',
    label: 'Satellite',
    faLabel: 'ماهواره‌ای (Satellite)',
    layerCode: 'google:s@EPSG:900913@png',
    template: '/raster/xyz/1.0.0/google:s@EPSG:900913@png/{z}/{x}/{y}.png',
  },
  {
    id: 'satellite-labels',
    label: 'Satellite with labels',
    faLabel: 'ماهواره‌ای با برچسب (Satellite with labels)',
    layerCode: 'google:y@EPSG:900913@png',
    template: '/raster/xyz/1.0.0/google:y@EPSG:900913@png/{z}/{x}/{y}.png',
  },
  {
    id: 'street',
    label: 'Street',
    faLabel: 'خیابانی (Street)',
    layerCode: 'google:p@EPSG:900913@png',
    template: '/raster/xyz/1.0.0/google:p@EPSG:900913@png/{z}/{x}/{y}.png',
  },
  {
    id: 'street-traffic',
    label: 'Street with traffic',
    faLabel: 'خیابانی با ترافیک (Street with traffic)',
    layerCode: 'google:p,traffic@EPSG:900913@png',
    template: '/raster/xyz/1.0.0/google:p,traffic@EPSG:900913@png/{z}/{x}/{y}.png',
  },
];

export const MIN_GOOGLE_TILE_ZOOM = 0;
export const MAX_GOOGLE_TILE_ZOOM = 20;

export function getGoogleTileLayerConfig(layerId) {
  return GOOGLE_TILE_LAYERS.find((layer) => layer.id === layerId) || null;
}

function parseStrictInteger(value) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  const trimmed = String(value).trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) ? num : null;
}

/**
 * بررسی امضای باینری PNG (89 50 4E 47 0D 0A 1A 0A)
 */
export function isPngBuffer(buffer) {
  if (!buffer || buffer.length < 8) return false;
  return (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

/**
 * اعتبارسنجی ورودی‌های Google Maps Tiles و ساخت مسیر نهایی Endpoint
 */
export function validateAndBuildGoogleTileRequest(input = {}) {
  const layerId = typeof input.layerId === 'string' ? input.layerId.trim() : '';
  const layerConfig = getGoogleTileLayerConfig(layerId);

  if (!layerConfig) {
    return {
      isValid: false,
      errors: { layerId: 'نوع لایه Google Maps Tile معتبر نیست.' },
      resolvedPath: null,
      layerConfig: null,
      coords: null,
    };
  }

  const errors = {};
  const z = parseStrictInteger(input.z);
  const x = parseStrictInteger(input.x);
  const y = parseStrictInteger(input.y);

  const zValid = z !== null && z >= MIN_GOOGLE_TILE_ZOOM && z <= MAX_GOOGLE_TILE_ZOOM;
  if (!zValid) {
    errors.z = `مقدار Zoom (z) باید عدد صحیح بین ${MIN_GOOGLE_TILE_ZOOM} تا ${MAX_GOOGLE_TILE_ZOOM} باشد.`;
  }

  const maxCoord = zValid ? 2 ** z : null;

  if (x === null || x < 0) {
    errors.x = 'مقدار X باید عدد صحیح نامنفی باشد.';
  } else if (zValid && x >= maxCoord) {
    errors.x = `مقدار X برای Zoom=${z} باید کوچک‌تر از ${maxCoord} (0 <= x < 2^z) باشد.`;
  }

  if (y === null || y < 0) {
    errors.y = 'مقدار Y باید عدد صحیح نامنفی باشد.';
  } else if (zValid && y >= maxCoord) {
    errors.y = `مقدار Y برای Zoom=${z} باید کوچک‌تر از ${maxCoord} (0 <= y < 2^z) باشد.`;
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      layerConfig,
      coords: null,
    };
  }

  const resolvedPath = `/raster/xyz/1.0.0/${layerConfig.layerCode}/${z}/${x}/${y}.png`;

  return {
    isValid: true,
    errors: {},
    resolvedPath,
    layerConfig,
    coords: { z, x, y },
  };
}
