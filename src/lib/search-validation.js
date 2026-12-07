/**
 * قوانین و اعتبارسنجی مشترک سرویس Search (کلاینت و سرور)
 */

export const SEARCH_SELECT_OPTIONS = [
  'poi',
  'city',
  'roads',
  'neighborhood',
  'county',
  'district',
  'landuse',
  'natural',
  'province',
  'woodwater',
  'nearby',
];

export const SEARCH_FILTER_OPTIONS = [
  'province',
  'city',
  'county',
  'region',
  'neighborhood',
  'distance',
  'polygon',
];

function isValidCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return false;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(num) && num >= min && num <= max;
}

export function isGeoJsonObject(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof value.type === 'string' &&
      value.type.trim().length > 0
  );
}

/**
 * اعتبارسنجی ورودی‌های Search و ساخت Body نهایی مطابق مستندات
 */
export function validateAndBuildSearchPayload(input = {}) {
  const errors = {};

  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text) {
    errors.text = 'متن جست‌وجو الزامی است.';
  }

  // select$: می‌تواند آرایه از کلاینت یا رشته comma-separated در سرور باشد
  let selectList = [];
  if (Array.isArray(input.selectValues)) {
    selectList = input.selectValues.map((item) => String(item).trim()).filter(Boolean);
  } else if (typeof input['select$'] === 'string' && input['select$'].trim()) {
    selectList = input['select$']
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  const invalidSelects = selectList.filter((item) => !SEARCH_SELECT_OPTIONS.includes(item));
  if (invalidSelects.length > 0) {
    errors.select$ = `مقادیر نامعتبر در select$: ${invalidSelects.join(', ')}`;
  }

  const filterType = typeof input.filterType === 'string' ? input.filterType.trim() : '';
  if (filterType && !SEARCH_FILTER_OPTIONS.includes(filterType)) {
    errors.filter$ = 'نوع فیلتر انتخاب‌شده معتبر نیست.';
  }

  const filterValue = typeof input['filter$'] === 'string' ? input['filter$'].trim() : '';

  const hasNearby = selectList.includes('nearby');
  const hasDistanceFilter =
    filterType === 'distance' || filterValue.toLowerCase().includes('distance');
  const coordsRequired = hasNearby || hasDistanceFilter;

  const rawLat = input.lat;
  const rawLon = input.lon;
  const hasLat = rawLat !== '' && rawLat !== null && rawLat !== undefined;
  const hasLon = rawLon !== '' && rawLon !== null && rawLon !== undefined;

  if (coordsRequired && (!hasLat || !hasLon)) {
    if (!hasLat) errors.lat = 'در صورت انتخاب nearby یا فیلتر distance، وارد کردن lat الزامی است.';
    if (!hasLon) errors.lon = 'در صورت انتخاب nearby یا فیلتر distance، وارد کردن lon الزامی است.';
  } else if (hasLat !== hasLon) {
    if (!hasLat) errors.lat = 'برای ارسال مختصات، مقدار lat نیز باید وارد شود.';
    if (!hasLon) errors.lon = 'برای ارسال مختصات، مقدار lon نیز باید وارد شود.';
  }

  if (hasLat && !isValidCoordinate(rawLat, -90, 90)) {
    errors.lat = 'عرض جغرافیایی (lat) باید عددی بین -90 تا 90 باشد.';
  }

  if (hasLon && !isValidCoordinate(rawLon, -180, 180)) {
    errors.lon = 'طول جغرافیایی (lon) باید عددی بین -180 تا 180 باشد.';
  }

  // polygon: فقط در صورت ارسال یا انتخاب فیلتر polygon بررسی شود
  let parsedPolygon = null;
  const shouldCheckPolygon =
    filterType === 'polygon' ||
    (input.polygon !== undefined && input.polygon !== null && String(input.polygon).trim() !== '');

  if (shouldCheckPolygon) {
    if (typeof input.polygon === 'string') {
      const trimmedPoly = input.polygon.trim();
      if (!trimmedPoly) {
        if (filterType === 'polygon') {
          errors.polygon = 'در صورت انتخاب فیلتر polygon، وارد کردن JSON معتبر الزامی است.';
        }
      } else {
        try {
          const parsed = JSON.parse(trimmedPoly);
          if (!isGeoJsonObject(parsed)) {
            errors.polygon = 'ساختار JSON باید یک آبجکت معتبر GeoJSON (دارای فیلد type) باشد.';
          } else {
            parsedPolygon = parsed;
          }
        } catch {
          errors.polygon = 'فرمت JSON واردشده برای polygon معتبر نیست.';
        }
      }
    } else if (input.polygon && typeof input.polygon === 'object') {
      if (!isGeoJsonObject(input.polygon)) {
        errors.polygon = 'ساختار polygon باید یک آبجکت معتبر GeoJSON (دارای فیلد type) باشد.';
      } else {
        parsedPolygon = input.polygon;
      }
    } else if (filterType === 'polygon') {
      errors.polygon = 'در صورت انتخاب فیلتر polygon، وارد کردن GeoJSON معتبر الزامی است.';
    }
  }

  const isValid = Object.keys(errors).length === 0;
  if (!isValid) {
    return { isValid: false, errors, payload: null };
  }

  const payload = { text };
  if (selectList.length > 0) {
    payload['select$'] = selectList.join(',');
  }
  if (filterValue) {
    payload['filter$'] = filterValue;
  }
  if (hasLat && hasLon) {
    payload.lat = Number(String(rawLat).trim());
    payload.lon = Number(String(rawLon).trim());
  }
  if (parsedPolygon) {
    payload.polygon = parsedPolygon;
  }

  return { isValid: true, errors: {}, payload };
}
