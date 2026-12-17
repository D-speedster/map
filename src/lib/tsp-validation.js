/**
 * قوانین و اعتبارسنجی مشترک سرویس TSP (بهینه‌سازی مسیردهی)
 * Endpoint رسمی: GET /vrp/tsp/v1/driving/{coordinates}
 * ترتیب مختصات در Path: Longitude,Latitude (جداکننده: ;)
 */

export const TSP_SOURCE_OPTIONS = ['any', 'first'];
export const TSP_DESTINATION_OPTIONS = ['any', 'last'];
export const TSP_ANNOTATION_OPTIONS = [
  'false',
  'true',
  'nodes',
  'distance',
  'duration',
  'datasources',
  'weight',
  'speed',
];
export const TSP_GEOMETRY_OPTIONS = ['polyline', 'polyline6', 'geojson'];
export const TSP_OVERVIEW_OPTIONS = ['simplified', 'full', 'false'];

function parseFiniteCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

/**
 * اعتبارسنجی ورودی‌های TSP و ساخت Path و Query String با URLSearchParams
 */
export function validateAndBuildTspRequest(input = {}) {
  const errors = {};

  const rawPoints = Array.isArray(input.points) ? input.points : [];
  if (rawPoints.length < 2) {
    errors.points = 'حداقل دو نقطه برای محاسبه مسیر TSP الزامی است.';
  }

  const formattedPoints = [];
  rawPoints.forEach((point, index) => {
    const lon = parseFiniteCoordinate(point?.lon ?? point?.longitude, -180, 180);
    const lat = parseFiniteCoordinate(point?.lat ?? point?.latitude, -90, 90);

    if (lon === null) {
      errors[`point_${index}_lon`] = `طول جغرافیایی (Longitude) نقطه ${index + 1} باید عددی بین -180 تا 180 باشد.`;
    }
    if (lat === null) {
      errors[`point_${index}_lat`] = `عرض جغرافیایی (Latitude) نقطه ${index + 1} باید عددی بین -90 تا 90 باشد.`;
    }

    if (lon !== null && lat !== null) {
      formattedPoints.push(`${lon},${lat}`);
    }
  });

  // پارامترهای اختیاری طبق مستندات Map.ir؛ اگر فرستاده نشوند مقدار پیش‌فرض سرویس در نظر گرفته می‌شود
  input = {
    ...input,
    roundtrip: input.roundtrip ?? true,
    source: input.source ?? 'any',
    destination: input.destination ?? 'any',
    steps: input.steps ?? false,
    annotations: input.annotations ?? 'false',
    geometries: input.geometries ?? 'polyline',
    overview: input.overview ?? 'simplified',
  };

  if (typeof input.roundtrip !== 'boolean') {
    errors.roundtrip = 'مقدار roundtrip باید از نوع boolean (true یا false) باشد.';
  }

  const source = typeof input.source === 'string' ? input.source.trim() : '';
  if (!TSP_SOURCE_OPTIONS.includes(source)) {
    errors.source = 'مقدار source فقط می‌تواند any یا first باشد.';
  }

  const destination = typeof input.destination === 'string' ? input.destination.trim() : '';
  if (!TSP_DESTINATION_OPTIONS.includes(destination)) {
    errors.destination = 'مقدار destination فقط می‌تواند any یا last باشد.';
  }

  if (
    typeof input.roundtrip === 'boolean' &&
    TSP_SOURCE_OPTIONS.includes(source) &&
    TSP_DESTINATION_OPTIONS.includes(destination)
  ) {
    const isFeasible =
      input.roundtrip === true || (source === 'first' && destination === 'last');
    if (!isFeasible) {
      errors.combination =
        'وقتی roundtrip برابر false است، فقط ترکیب source=first و destination=last مجاز می‌باشد.';
    }
  }

  if (typeof input.steps !== 'boolean') {
    errors.steps = 'مقدار steps باید از نوع boolean (true یا false) باشد.';
  }

  const annotations = typeof input.annotations === 'string' ? input.annotations.trim() : '';
  if (!TSP_ANNOTATION_OPTIONS.includes(annotations)) {
    errors.annotations = 'مقدار annotations معتبر نیست.';
  }

  const geometries = typeof input.geometries === 'string' ? input.geometries.trim() : '';
  if (!TSP_GEOMETRY_OPTIONS.includes(geometries)) {
    errors.geometries = 'مقدار geometries فقط می‌تواند polyline، polyline6 یا geojson باشد.';
  }

  const overview = typeof input.overview === 'string' ? input.overview.trim() : '';
  if (!TSP_OVERVIEW_OPTIONS.includes(overview)) {
    errors.overview = 'مقدار overview فقط می‌تواند simplified، full یا false باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
    };
  }

  const coordinates = formattedPoints.join(';');
  const query = new URLSearchParams();
  query.set('roundtrip', String(input.roundtrip));
  query.set('source', source);
  query.set('destination', destination);
  query.set('steps', String(input.steps));
  query.set('annotations', annotations);
  query.set('geometries', geometries);
  query.set('overview', overview);

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/vrp/tsp/v1/driving/${coordinates}?${query.toString()}`,
  };
}
