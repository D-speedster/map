/**
 * قوانین و اعتبارسنجی مشترک سرویس Route / مسیریابی (کلاینت و سرور)
 * متد رسمی: GET
 * پیشوند مسیر: /routes/
 * ترتیب مختصات: Longitude,Latitude (جداکننده نقاط: ;)
 */

export const ROUTE_MODES = [
  {
    id: 'route',
    label: 'خودرو عادی',
    pathPrefix: '/routes/route/v1/driving',
    endpointTemplate: '/routes/route/v1/driving/{coordinates}',
  },
  {
    id: 'tarh',
    label: 'طرح ترافیک',
    pathPrefix: '/routes/tarh/v1/driving',
    endpointTemplate: '/routes/tarh/v1/driving/{coordinates}',
  },
  {
    id: 'zojofard',
    label: 'زوج و فرد',
    pathPrefix: '/routes/zojofard/v1/driving',
    endpointTemplate: '/routes/zojofard/v1/driving/{coordinates}',
  },
  {
    id: 'bicycle',
    label: 'دوچرخه',
    pathPrefix: '/routes/bicycle/v1/driving',
    endpointTemplate: '/routes/bicycle/v1/driving/{coordinates}',
  },
  {
    id: 'foot',
    label: 'پیاده',
    pathPrefix: '/routes/foot/v1/driving',
    endpointTemplate: '/routes/foot/v1/driving/{coordinates}',
  },
];

export const ROUTE_INPUT_MODES = {
  COORDINATES: 'coordinates',
  POLYLINE: 'polyline',
};

export const ROUTE_OVERVIEW_OPTIONS = ['full', 'simplified', 'false'];
export const ROUTE_GEOMETRIES_OPTIONS = ['polyline', 'polyline6', 'geojson'];

export function getRouteModeConfig(modeId) {
  return ROUTE_MODES.find((m) => m.id === modeId) || null;
}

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
  const normalized = value === false ? 'false' : typeof value === 'string' ? value.trim() : '';
  if (!normalized) {
    return { provided: false, valid: true, value: null };
  }
  if (allowedValues.includes(normalized)) {
    return { provided: true, valid: true, value: normalized };
  }
  return { provided: true, valid: false, value: null };
}

/**
 * اعتبارسنجی ورودی‌های سرویس Route و ساخت مسیر نهایی Endpoint و Query String
 */
export function validateAndBuildRouteRequest(input = {}) {
  const modeId = typeof input.routeType === 'string' ? input.routeType.trim() : 'route';
  const modeConfig = getRouteModeConfig(modeId);

  if (!modeConfig) {
    return {
      isValid: false,
      errors: { routeType: 'نوع مسیریابی انتخاب‌شده معتبر نیست.' },
      resolvedPath: null,
      displayPath: null,
      modeConfig: null,
    };
  }

  const inputMode =
    input.inputMode === ROUTE_INPUT_MODES.POLYLINE
      ? ROUTE_INPUT_MODES.POLYLINE
      : input.inputMode === ROUTE_INPUT_MODES.COORDINATES
      ? ROUTE_INPUT_MODES.COORDINATES
      : '';

  if (!inputMode) {
    return {
      isValid: false,
      errors: { inputMode: 'حالت ورودی باید مختصات نقاط یا Polyline باشد.' },
      resolvedPath: null,
      displayPath: null,
      modeConfig,
    };
  }

  const errors = {};
  let encodedCoordinates = '';
  let displayCoordinates = '';

  if (inputMode === ROUTE_INPUT_MODES.COORDINATES) {
    const points = normalizePoints(input.points);

    if (points.length < 2) {
      errors.points = 'حداقل دو نقطه (مبدا و مقصد) برای مسیریابی الزامی است.';
    } else {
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

      encodedCoordinates = formattedPoints.join(';');
      displayCoordinates = encodedCoordinates;
    }
  } else {
    const rawPolyline = typeof input.polyline === 'string' ? input.polyline.trim() : '';
    if (!rawPolyline) {
      errors.polyline = 'وارد کردن مقدار Polyline الزامی است.';
    } else {
      let innerPolyline = rawPolyline;
      const wrappedMatch = rawPolyline.match(/^polyline\((.*)\)$/s);
      if (wrappedMatch) {
        innerPolyline = wrappedMatch[1].trim();
      }

      if (!innerPolyline) {
        errors.polyline = 'مقدار داخل polyline(...) نمی‌تواند خالی باشد.';
      } else if (/\s/.test(innerPolyline)) {
        errors.polyline = 'رشته Polyline نباید شامل فاصله یا خط جدید باشد.';
      } else {
        displayCoordinates = `polyline(${innerPolyline})`;
        encodedCoordinates = `polyline(${encodeURIComponent(innerPolyline)})`;
      }
    }
  }

  const alternativesParsed = parseOptionalBooleanParam(input.alternatives);
  if (!alternativesParsed.valid) {
    errors.alternatives = 'مقدار alternatives باید true یا false باشد.';
  }

  const stepsParsed = parseOptionalBooleanParam(input.steps);
  if (!stepsParsed.valid) {
    errors.steps = 'مقدار steps باید true یا false باشد.';
  }

  const overviewParsed = parseOptionalEnumParam(input.overview, ROUTE_OVERVIEW_OPTIONS);
  if (!overviewParsed.valid) {
    errors.overview = 'مقدار overview باید یکی از full، simplified یا false باشد.';
  }

  const geometriesParsed = parseOptionalEnumParam(input.geometries, ROUTE_GEOMETRIES_OPTIONS);
  if (!geometriesParsed.valid) {
    errors.geometries = 'مقدار geometries باید یکی از polyline، polyline6 یا geojson باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      displayPath: null,
      modeConfig,
    };
  }

  const query = new URLSearchParams();
  if (alternativesParsed.provided) {
    query.set('alternatives', alternativesParsed.value);
  }
  if (stepsParsed.provided) {
    query.set('steps', stepsParsed.value);
  }
  if (overviewParsed.provided) {
    query.set('overview', overviewParsed.value);
  }
  if (geometriesParsed.provided) {
    query.set('geometries', geometriesParsed.value);
  }

  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';

  return {
    isValid: true,
    errors: {},
    resolvedPath: `${modeConfig.pathPrefix}/${encodedCoordinates}${suffix}`,
    displayPath: `${modeConfig.pathPrefix}/${displayCoordinates}${suffix}`,
    modeConfig,
  };
}
