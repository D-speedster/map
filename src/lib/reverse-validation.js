/**
 * قوانین و اعتبارسنجی مشترک سرویس Reverse Geocoding (کلاینت و سرور)
 * حالت‌ها:
 * - Full Reverse Geocoding: GET /reverse/?lat={lat}&lon={lon}
 * - Fast Reverse Geocoding: GET /fast-reverse/?lat={lat}&lon={lon}
 */

export const REVERSE_MODES = [
  {
    id: 'full',
    label: 'Full Reverse Geocoding',
    faLabel: 'آدرسیابی کامل (Full)',
    endpoint: '/reverse/',
  },
  {
    id: 'fast',
    label: 'Fast Reverse Geocoding',
    faLabel: 'آدرسیابی سریع (Fast)',
    endpoint: '/fast-reverse/',
  },
];

export function getReverseModeConfig(modeId) {
  return REVERSE_MODES.find((m) => m.id === modeId) || null;
}

function isValidCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return false;
  const trimmed = String(value).trim();
  if (!trimmed) return false;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max;
}

/**
 * اعتبارسنجی ورودی‌های Reverse Geocoding و ساخت مسیر نهایی Endpoint
 */
export function validateAndBuildReverseRequest(input = {}) {
  const modeId = typeof input.modeId === 'string' ? input.modeId.trim() : '';
  const modeConfig = getReverseModeConfig(modeId);

  if (!modeConfig) {
    return {
      isValid: false,
      errors: { modeId: 'حالت سرویس Reverse Geocoding معتبر نیست.' },
      resolvedPath: null,
      modeConfig: null,
    };
  }

  const errors = {};
  const rawLat = input.lat;
  const rawLon = input.lon;

  if (!isValidCoordinate(rawLat, -90, 90)) {
    errors.lat = 'عرض جغرافیایی (Latitude) باید عددی بین -90 تا 90 باشد.';
  }

  if (!isValidCoordinate(rawLon, -180, 180)) {
    errors.lon = 'طول جغرافیایی (Longitude) باید عددی بین -180 تا 180 باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      modeConfig,
    };
  }

  const latNum = Number(String(rawLat).trim());
  const lonNum = Number(String(rawLon).trim());
  const query = new URLSearchParams({
    lat: String(latNum),
    lon: String(lonNum),
  });

  return {
    isValid: true,
    errors: {},
    resolvedPath: `${modeConfig.endpoint}?${query.toString()}`,
    modeConfig,
  };
}

/**
 * اعتبارسنجی ورودی‌های Reverse Geocoding with Plaque و ساخت مسیر نهایی Endpoint
 * Endpoint رسمی: GET /reverse/no/?lat={lat}&lon={lon}
 */
export function validateAndBuildReversePlaqueRequest(input = {}) {
  const errors = {};
  const rawLat = input.lat;
  const rawLon = input.lon;

  if (!isValidCoordinate(rawLat, -90, 90)) {
    errors.lat = 'عرض جغرافیایی (Latitude) باید عددی بین -90 تا 90 باشد.';
  }

  if (!isValidCoordinate(rawLon, -180, 180)) {
    errors.lon = 'طول جغرافیایی (Longitude) باید عددی بین -180 تا 180 باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
    };
  }

  const latNum = Number(String(rawLat).trim());
  const lonNum = Number(String(rawLon).trim());
  const query = new URLSearchParams({
    lat: String(latNum),
    lon: String(lonNum),
  });

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/reverse/no/?${query.toString()}`,
  };
}
