/**
 * قوانین و اعتبارسنجی مشترک سرویس Static Map (کروکی نقشه)
 * Endpoint رسمی: GET /static
 * پارامترها: width, height, zoom_level, markers (و center در حالت چند Marker)
 */

export const STATIC_MAP_COLORS = [
  'black',
  'blue',
  'destination',
  'green',
  'magenta',
  'navyblue',
  'orange',
  'origin',
  'pink',
  'red',
  'skyblue',
  'teal',
  'white',
  'yellow',
];

const STATIC_MAP_COLOR_SET = new Set(STATIC_MAP_COLORS);

function parsePositiveInteger(value) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function parseZoomLevel(value) {
  const num = parsePositiveInteger(value);
  return num !== null && num >= 1 && num <= 20 ? num : null;
}

function parseCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

/**
 * اعتبارسنجی ورودی‌های Static Map و ساخت مسیر نهایی با URLSearchParams
 */
export function validateAndBuildStaticMapRequest(input = {}) {
  const errors = {};

  const width = parsePositiveInteger(input.width);
  if (width === null) {
    errors.width = 'عرض تصویر (width) باید عدد صحیح مثبت باشد.';
  }

  const height = parsePositiveInteger(input.height);
  if (height === null) {
    errors.height = 'ارتفاع تصویر (height) باید عدد صحیح مثبت باشد.';
  }

  const zoomLevel = parseZoomLevel(input.zoom_level);
  if (zoomLevel === null) {
    errors.zoom_level = 'بزرگ‌نمایی (zoom_level) باید عدد صحیح بین 1 تا 20 باشد.';
  }

  const rawMarkers = Array.isArray(input.markers) ? input.markers : [];
  if (rawMarkers.length === 0) {
    errors.markers = 'حداقل یک نشانگر (Marker) الزامی است.';
  }

  const normalizedMarkers = [];
  rawMarkers.forEach((marker, index) => {
    const color = typeof marker?.color === 'string' ? marker.color.trim().toLowerCase() : '';
    const rawLabel = typeof marker?.label === 'string' ? marker.label.trim() : '';
    const lon = parseCoordinate(marker?.lon ?? marker?.longitude, -180, 180);
    const lat = parseCoordinate(marker?.lat ?? marker?.latitude, -90, 90);

    if (!STATIC_MAP_COLOR_SET.has(color)) {
      errors[`marker_${index}_color`] = `رنگ نشانگر ${index + 1} معتبر نیست.`;
    }

    if (!rawLabel) {
      errors[`marker_${index}_label`] = `برچسب (label) نشانگر ${index + 1} الزامی است.`;
    } else if (/[\|\r\n]/.test(rawLabel)) {
      errors[`marker_${index}_label`] = `برچسب نشانگر ${index + 1} نباید شامل کاراکتر | یا خط جدید باشد.`;
    }

    if (lon === null) {
      errors[`marker_${index}_lon`] = `طول جغرافیایی (Longitude) نشانگر ${index + 1} باید بین -180 تا 180 باشد.`;
    }

    if (lat === null) {
      errors[`marker_${index}_lat`] = `عرض جغرافیایی (Latitude) نشانگر ${index + 1} باید بین -90 تا 90 باشد.`;
    }

    if (
      STATIC_MAP_COLOR_SET.has(color) &&
      rawLabel &&
      !/[\|\r\n]/.test(rawLabel) &&
      lon !== null &&
      lat !== null
    ) {
      normalizedMarkers.push(`color:${color}|label:${rawLabel}|${lon},${lat}`);
    }
  });

  const needsCenter = rawMarkers.length > 1;
  let centerValue = null;

  if (needsCenter) {
    const centerLon = parseCoordinate(input.center?.lon ?? input.center?.longitude, -180, 180);
    const centerLat = parseCoordinate(input.center?.lat ?? input.center?.latitude, -90, 90);

    if (centerLon === null) {
      errors.center_lon = 'طول جغرافیایی مرکز نقشه (center lon) در حالت چند نشانگر الزامی و بین -180 تا 180 است.';
    }
    if (centerLat === null) {
      errors.center_lat = 'عرض جغرافیایی مرکز نقشه (center lat) در حالت چند نشانگر الزامی و بین -90 تا 90 است.';
    }
    if (centerLon !== null && centerLat !== null) {
      centerValue = `${centerLon},${centerLat}`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
    };
  }

  const query = new URLSearchParams();
  query.set('width', String(width));
  query.set('height', String(height));
  normalizedMarkers.forEach((m) => query.append('markers', m));
  if (centerValue) {
    query.set('center', centerValue);
  }
  query.set('zoom_level', String(zoomLevel));

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/static?${query.toString()}`,
  };
}
