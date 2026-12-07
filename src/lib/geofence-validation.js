/**
 * قوانین و اعتبارسنجی مشترک سرویس Geofence (کلاینت و سرور)
 * عملیات‌ها:
 * 1) بارگذاری نواحی: POST /geofence/stages/ (multipart/form-data با فیلد polygons)
 * 2) بررسی نقطه: GET /geofence/boundaries/?lat=...&lon=...
 */

export const GEOFENCE_MODES = [
  {
    id: 'stages',
    label: 'بارگذاری نواحی (Upload)',
    method: 'POST',
    endpoint: '/geofence/stages/',
  },
  {
    id: 'boundaries',
    label: 'بررسی نقطه (Boundaries)',
    method: 'GET',
    endpoint: '/geofence/boundaries/',
  },
];

export function getGeofenceModeConfig(modeId) {
  return GEOFENCE_MODES.find((m) => m.id === modeId) || null;
}

function isValidPosition(pos) {
  if (!Array.isArray(pos) || pos.length < 2) return false;
  const lon = pos[0];
  const lat = pos[1];
  return (
    typeof lon === 'number' &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180 &&
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90
  );
}

function isValidLinearRing(ring) {
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isValidPosition)) {
    return false;
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

function isValidPolygonCoords(coords) {
  return Array.isArray(coords) && coords.length >= 1 && coords.every(isValidLinearRing);
}

function validatePolygonGeometry(geometry) {
  if (!geometry || typeof geometry !== 'object' || Array.isArray(geometry)) {
    return 'ساختار هندسه (geometry) نامعتبر است.';
  }
  if (geometry.type === 'Polygon') {
    return isValidPolygonCoords(geometry.coordinates)
      ? null
      : 'مختصات Polygon نامعتبر است (حداقل ۴ نقطه در هر حلقه با بازه معتبر مختصات لازم است).';
  }
  if (geometry.type === 'MultiPolygon') {
    const valid =
      Array.isArray(geometry.coordinates) &&
      geometry.coordinates.length >= 1 &&
      geometry.coordinates.every(isValidPolygonCoords);
    return valid ? null : 'مختصات MultiPolygon نامعتبر است.';
  }
  return 'نوع هندسه باید Polygon یا MultiPolygon باشد.';
}

/**
 * اعتبارسنجی ساختار GeoJSON برای آپلود در Geofence
 * پشتیبانی از Polygon، MultiPolygon، Feature و FeatureCollection
 */
export function validateGeoJsonForGeofence(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      isValid: false,
      error: 'ساختار فایل باید یک آبجکت معتبر GeoJSON باشد.',
    };
  }

  const { type } = data;
  if (type === 'Polygon' || type === 'MultiPolygon') {
    const geomErr = validatePolygonGeometry(data);
    return geomErr ? { isValid: false, error: geomErr } : { isValid: true, error: null };
  }

  if (type === 'Feature') {
    const geomErr = validatePolygonGeometry(data.geometry);
    return geomErr ? { isValid: false, error: geomErr } : { isValid: true, error: null };
  }

  if (type === 'FeatureCollection') {
    if (!Array.isArray(data.features) || data.features.length === 0) {
      return {
        isValid: false,
        error: 'FeatureCollection باید حداقل یک Feature معتبر داشته باشد.',
      };
    }

    for (let i = 0; i < data.features.length; i += 1) {
      const feature = data.features[i];
      if (!feature || feature.type !== 'Feature') {
        return {
          isValid: false,
          error: `آیتم ${i + 1} در features یک Feature معتبر نیست.`,
        };
      }
      const geomErr = validatePolygonGeometry(feature.geometry);
      if (geomErr) {
        return {
          isValid: false,
          error: `خطا در هندسه Feature شماره ${i + 1}: ${geomErr}`,
        };
      }
    }

    return { isValid: true, error: null };
  }

  return {
    isValid: false,
    error: 'نوع GeoJSON باید یکی از Polygon، MultiPolygon، Feature یا FeatureCollection باشد.',
  };
}

function parseCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

/**
 * اعتبارسنجی ورودی‌های بررسی نقطه Geofence و ساخت Query String
 */
export function validateAndBuildGeofenceBoundariesRequest(input = {}) {
  const errors = {};
  const lat = parseCoordinate(input.lat, -90, 90);
  const lon = parseCoordinate(input.lon, -180, 180);

  if (lat === null) {
    errors.lat = 'عرض جغرافیایی (lat) باید عددی بین -90 تا 90 باشد.';
  }
  if (lon === null) {
    errors.lon = 'طول جغرافیایی (lon) باید عددی بین -180 تا 180 باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
    };
  }

  const query = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
  });

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/geofence/boundaries/?${query.toString()}`,
  };
}

/**
 * تشخیص پاسخ NotFound واقعی Map.ir برای بررسی نقطه Geofence
 * صرف کد وضعیت 404 بدون بدنه معتبر NotFound به معنی خارج از محدوده نیست.
 */
export function isGeofenceNotFoundResponse(status, body) {
  if (status !== 404 || !body || typeof body !== 'object' || Array.isArray(body)) {
    return false;
  }
  return (
    body.code === 'NotFound' ||
    body.status === 'NotFound' ||
    String(body.message || '').trim().toLowerCase() === 'notfound'
  );
}
