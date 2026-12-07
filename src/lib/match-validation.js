/**
 * قوانین و اعتبارسنجی مشترک سرویس Match / نگاشت مختصات (کلاینت و سرور)
 * متد رسمی: GET
 * Endpoint رسمی: /routes/match/v1/driving/{coordinates}
 * ترتیب مختصات: Longitude,Latitude (جداکننده نقاط: ;)
 */

export const MATCH_ENDPOINT_TEMPLATE = '/routes/match/v1/driving/{coordinates}';
export const MATCH_ENDPOINT_PREFIX = '/routes/match/v1/driving';

export const MATCH_GEOMETRIES_OPTIONS = ['polyline', 'polyline6', 'geojson'];
export const MATCH_GAPS_OPTIONS = ['split', 'ignore'];
export const MATCH_ANNOTATION_PARTS = [
  'nodes',
  'distance',
  'duration',
  'datasources',
  'weight',
  'speed',
];

function isValidCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') {
    return false;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return false;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max;
}

function normalizePoints(rawPoints) {
  if (!Array.isArray(rawPoints)) return [];
  return rawPoints.map((point) => ({
    lon: point?.lon ?? point?.longitude ?? '',
    lat: point?.lat ?? point?.latitude ?? '',
  }));
}

function parseOptionalBooleanParam(value) {
  if (value === undefined || value === null || value === '') {
    return { provided: false, valid: true, value: null };
  }
  if (value === true || value === 'true') {
    return { provided: true, valid: true, value: 'true' };
  }
  if (value === false || value === 'false') {
    return { provided: true, valid: true, value: 'false' };
  }
  return { provided: true, valid: false, value: null };
}

function parseOptionalEnumParam(value, allowedValues) {
  if (value === undefined || value === null || value === '') {
    return { provided: false, valid: true, value: null };
  }
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (!normalized) {
    return { provided: false, valid: true, value: null };
  }
  if (allowedValues.includes(normalized)) {
    return { provided: true, valid: true, value: normalized };
  }
  return { provided: true, valid: false, value: null };
}

function splitListInput(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => (item === null || item === undefined ? '' : String(item).trim()));
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    return trimmed.split(/[;,]/).map((item) => item.trim());
  }
  return null;
}

function parseAnnotationsParam(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { provided: false, valid: true, value: null };
  }
  if (raw === true || raw === 'true') {
    return { provided: true, valid: true, value: 'true' };
  }
  if (raw === false || raw === 'false') {
    return { provided: true, valid: true, value: 'false' };
  }

  let items = null;
  if (Array.isArray(raw)) {
    items = raw.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
    if (items.length === 0) {
      return { provided: false, valid: true, value: null };
    }
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { provided: false, valid: true, value: null };
    }
    items = trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  } else {
    return { provided: true, valid: false, value: null };
  }

  if (items.length === 1 && (items[0] === 'true' || items[0] === 'false')) {
    return { provided: true, valid: true, value: items[0] };
  }

  const deduped = [];
  for (const item of items) {
    if (!MATCH_ANNOTATION_PARTS.includes(item)) {
      return { provided: true, valid: false, value: null };
    }
    if (!deduped.includes(item)) {
      deduped.push(item);
    }
  }

  return { provided: true, valid: true, value: deduped.join(',') };
}

/**
 * اعتبارسنجی ورودی‌های سرویس Match و ساخت مسیر نهایی Endpoint و Query String
 */
export function validateAndBuildMatchRequest(input = {}) {
  const errors = {};
  const points = normalizePoints(input.points);

  if (points.length < 2) {
    errors.points = 'حداقل دو نقطه مختصات برای نگاشت مسیر (Match) الزامی است.';
  }

  const formattedPoints = [];
  points.forEach((point, index) => {
    const lonValid = isValidCoordinate(point.lon, -180, 180);
    const latValid = isValidCoordinate(point.lat, -90, 90);

    if (!lonValid) {
      errors[`point_${index}_lon`] = `طول جغرافیایی (Longitude) نقطه ${index + 1} باید عددی بین -180 تا 180 باشد.`;
    }
    if (!latValid) {
      errors[`point_${index}_lat`] = `عرض جغرافیایی (Latitude) نقطه ${index + 1} باید عددی بین -90 تا 90 باشد.`;
    }

    if (lonValid && latValid) {
      const lonNum = Number(String(point.lon).trim());
      const latNum = Number(String(point.lat).trim());
      formattedPoints.push(`${lonNum},${latNum}`);
    }
  });

  const stepsParsed = parseOptionalBooleanParam(input.steps);
  if (!stepsParsed.valid) {
    errors.steps = 'مقدار steps باید true یا false باشد.';
  }

  const tidyParsed = parseOptionalBooleanParam(input.tidy);
  if (!tidyParsed.valid) {
    errors.tidy = 'مقدار tidy باید true یا false باشد.';
  }

  const geometriesParsed = parseOptionalEnumParam(input.geometries, MATCH_GEOMETRIES_OPTIONS);
  if (!geometriesParsed.valid) {
    errors.geometries = 'مقدار geometries باید یکی از polyline، polyline6 یا geojson باشد.';
  }

  const gapsParsed = parseOptionalEnumParam(input.gaps, MATCH_GAPS_OPTIONS);
  if (!gapsParsed.valid) {
    errors.gaps = 'مقدار gaps باید split یا ignore باشد.';
  }

  const annotationsParsed = parseAnnotationsParam(input.annotations);
  if (!annotationsParsed.valid) {
    errors.annotations =
      'مقدار annotations باید true، false یا ترکیبی از nodes، distance، duration، datasources، weight و speed باشد.';
  }

  // timestamps: آرایه یا رشته جداشده با ; به تعداد نقاط، integer و یکنواخت افزایشی
  let timestampsValue = null;
  if (input.timestamps !== undefined && input.timestamps !== null && input.timestamps !== '') {
    const rawList = splitListInput(input.timestamps);
    if (!rawList || rawList.length === 0) {
      errors.timestamps = 'فرمت timestamps نامعتبر است.';
    } else if (rawList.length !== points.length) {
      errors.timestamps = `تعداد timestamps (${rawList.length}) باید با تعداد نقاط (${points.length}) برابر باشد.`;
    } else {
      const nums = [];
      let validList = true;
      for (let i = 0; i < rawList.length; i += 1) {
        const item = rawList[i];
        if (!/^-?\d+$/.test(item)) {
          validList = false;
          errors.timestamps = `مقدار timestamp در ردیف ${i + 1} باید عدد صحیح (integer) باشد.`;
          break;
        }
        const num = Number(item);
        if (!Number.isSafeInteger(num)) {
          validList = false;
          errors.timestamps = `مقدار timestamp در ردیف ${i + 1} معتبر نیست.`;
          break;
        }
        if (i > 0 && num < nums[i - 1]) {
          validList = false;
          errors.timestamps = 'مقادیر timestamps باید به‌صورت یکنواخت افزایشی باشند.';
          break;
        }
        nums.push(num);
      }
      if (validList) {
        timestampsValue = nums.join(';');
      }
    }
  }

  // radiuses: آرایه یا رشته جداشده با ; به تعداد نقاط، عدد معتبر >= 0
  let radiusesValue = null;
  if (input.radiuses !== undefined && input.radiuses !== null && input.radiuses !== '') {
    const rawList = splitListInput(input.radiuses);
    if (!rawList || rawList.length === 0) {
      errors.radiuses = 'فرمت radiuses نامعتبر است.';
    } else if (rawList.length !== points.length) {
      errors.radiuses = `تعداد radiuses (${rawList.length}) باید با تعداد نقاط (${points.length}) برابر باشد.`;
    } else {
      const nums = [];
      let validList = true;
      for (let i = 0; i < rawList.length; i += 1) {
        const item = rawList[i];
        if (!item) {
          validList = false;
          errors.radiuses = `مقدار radius در ردیف ${i + 1} نمی‌تواند خالی باشد.`;
          break;
        }
        const num = Number(item);
        if (!Number.isFinite(num) || num < 0) {
          validList = false;
          errors.radiuses = `مقدار radius در ردیف ${i + 1} باید عددی بزرگ‌تر یا مساوی صفر باشد.`;
          break;
        }
        nums.push(num);
      }
      if (validList) {
        radiusesValue = nums.join(';');
      }
    }
  }

  // waypoints: آرایه اندیس‌های معتبر نقاط (0 تا points.length - 1)
  let waypointsValue = null;
  if (input.waypoints !== undefined && input.waypoints !== null && input.waypoints !== '') {
    const rawList = splitListInput(input.waypoints);
    if (!rawList || rawList.length === 0 || rawList.some((item) => item === '')) {
      errors.waypoints = 'فرمت waypoints نامعتبر است.';
    } else if (rawList.length > points.length) {
      errors.waypoints = `تعداد waypoints نباید از تعداد نقاط (${points.length}) بیشتر باشد.`;
    } else {
      const indices = [];
      const seen = new Set();
      let validList = true;
      for (let i = 0; i < rawList.length; i += 1) {
        const item = rawList[i];
        if (!/^\d+$/.test(item)) {
          validList = false;
          errors.waypoints = `اندیس waypoint در ردیف ${i + 1} باید عدد صحیح نامنفی باشد.`;
          break;
        }
        const idx = Number(item);
        if (!Number.isSafeInteger(idx) || idx < 0 || idx >= points.length) {
          validList = false;
          errors.waypoints = `اندیس waypoint (${idx}) باید بین 0 تا ${Math.max(0, points.length - 1)} باشد.`;
          break;
        }
        if (seen.has(idx)) {
          validList = false;
          errors.waypoints = `اندیس waypoint تکراری (${idx}) مجاز نیست.`;
          break;
        }
        seen.add(idx);
        indices.push(idx);
      }
      if (validList) {
        waypointsValue = indices.join(';');
      }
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
  if (stepsParsed.provided) query.set('steps', stepsParsed.value);
  if (geometriesParsed.provided) query.set('geometries', geometriesParsed.value);
  if (annotationsParsed.provided) query.set('annotations', annotationsParsed.value);
  if (timestampsValue !== null) query.set('timestamps', timestampsValue);
  if (radiusesValue !== null) query.set('radiuses', radiusesValue);
  if (gapsParsed.provided) query.set('gaps', gapsParsed.value);
  if (tidyParsed.provided) query.set('tidy', tidyParsed.value);
  if (waypointsValue !== null) query.set('waypoints', waypointsValue);

  const coordinates = formattedPoints.join(';');
  const queryString = query.toString();
  const resolvedPath = `${MATCH_ENDPOINT_PREFIX}/${coordinates}${queryString ? `?${queryString}` : ''}`;

  return {
    isValid: true,
    errors: {},
    resolvedPath,
  };
}
