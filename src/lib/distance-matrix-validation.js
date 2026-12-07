/**
 * قوانین و اعتبارسنجی مشترک سرویس Distance Matrix (ماتریس فاصله)
 * Endpoint رسمی: GET /distancematrix
 * ساختار هر نقطه: ID,lat,lon (جداکننده بین نقاط: |)
 */

export const DISTANCE_MATRIX_FILTERS = ['distance', 'duration'];

function parseFiniteCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

function validatePointList(rawPoints, prefix, label, errors) {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) {
    errors[prefix] = `حداقل یک ${label} الزامی است.`;
    return [];
  }

  const formatted = [];
  rawPoints.forEach((point, index) => {
    const rawId = typeof point?.id === 'string' ? point.id.trim() : '';
    const lat = parseFiniteCoordinate(point?.lat ?? point?.latitude, -90, 90);
    const lon = parseFiniteCoordinate(point?.lon ?? point?.longitude, -180, 180);

    if (!rawId) {
      errors[`${prefix}_${index}_id`] = `شناسه (ID) ${label} ${index + 1} الزامی است.`;
    } else if (/[\|,\r\n]/.test(rawId)) {
      errors[`${prefix}_${index}_id`] = `شناسه (ID) ${label} ${index + 1} نباید شامل کاراکترهای | یا , باشد.`;
    }

    if (lat === null) {
      errors[`${prefix}_${index}_lat`] = `عرض جغرافیایی (Latitude) ${label} ${index + 1} باید عددی بین -90 تا 90 باشد.`;
    }

    if (lon === null) {
      errors[`${prefix}_${index}_lon`] = `طول جغرافیایی (Longitude) ${label} ${index + 1} باید عددی بین -180 تا 180 باشد.`;
    }

    if (rawId && !/[\|,\r\n]/.test(rawId) && lat !== null && lon !== null) {
      formatted.push(`${rawId},${lat},${lon}`);
    }
  });

  return formatted;
}

/**
 * اعتبارسنجی ورودی‌های Distance Matrix و ساخت Query String با URLSearchParams
 */
export function validateAndBuildDistanceMatrixRequest(input = {}) {
  const errors = {};

  const origins = validatePointList(input.origins, 'origins', 'مبدأ', errors);
  const destinations = validatePointList(input.destinations, 'destinations', 'مقصد', errors);

  if (typeof input.sorted !== 'boolean') {
    errors.sorted = 'مقدار مرتب‌سازی (sorted) باید از نوع boolean (true یا false) باشد.';
  }

  const filterType = typeof input.filterType === 'string' ? input.filterType.trim() : '';
  if (!DISTANCE_MATRIX_FILTERS.includes(filterType)) {
    errors.filterType = 'نوع خروجی (filter) باید distance یا duration باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
    };
  }

  const query = new URLSearchParams();
  query.set('origins', origins.join('|'));
  query.set('destinations', destinations.join('|'));
  query.set('sorted', String(input.sorted));
  query.set('$filter', `type eq ${filterType}`);

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/distancematrix?${query.toString()}`,
  };
}
