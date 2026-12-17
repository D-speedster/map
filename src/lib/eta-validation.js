/**
 * قوانین و اعتبارسنجی مشترک سرویس ETA (کلاینت و سرور)
 * مسیر فعال روی map.ir: GET /eta/driving/{coordinates}
 * (مسیر /eta/route/v1/driving/ در مستندات، با کلید معتبر خطای ۴۰۰ می‌دهد؛ مسیر درست از Postman رسمی Map.ir است)
 * ترتیب مختصات در این سرویس: Longitude,Latitude
 */

export const ETA_INPUT_MODES = {
  COORDINATES: 'coordinates',
  POLYLINE: 'polyline',
};

function isValidCoordinate(value, min, max) {
  if (value === '' || value === null || value === undefined) return false;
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

/**
 * اعتبارسنجی ورودی‌های ETA و ساخت مسیر نهایی Endpoint
 */
export function validateAndBuildEtaRequest(input = {}) {
  const mode = input.mode === ETA_INPUT_MODES.POLYLINE
    ? ETA_INPUT_MODES.POLYLINE
    : input.mode === ETA_INPUT_MODES.COORDINATES
    ? ETA_INPUT_MODES.COORDINATES
    : '';

  if (!mode) {
    return {
      isValid: false,
      errors: { mode: 'حالت ورودی باید مختصات نقاط یا Polyline باشد.' },
      resolvedPath: null,
      displayPath: null,
    };
  }

  const errors = {};

  if (mode === ETA_INPUT_MODES.COORDINATES) {
    const points = normalizePoints(input.points);

    if (points.length < 2) {
      errors.points = 'حداقل دو نقطه (مبدا و مقصد) برای محاسبه ETA الزامی است.';
      return {
        isValid: false,
        errors,
        resolvedPath: null,
        displayPath: null,
      };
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

    if (Object.keys(errors).length > 0) {
      return {
        isValid: false,
        errors,
        resolvedPath: null,
        displayPath: null,
      };
    }

    const coordinates = formattedPoints.join(';');
    const resolvedPath = `/eta/driving/${coordinates}`;

    return {
      isValid: true,
      errors: {},
      resolvedPath,
      displayPath: resolvedPath,
    };
  }

  // حالت Polyline
  const rawPolyline = typeof input.polyline === 'string' ? input.polyline.trim() : '';
  if (!rawPolyline) {
    errors.polyline = 'وارد کردن مقدار Polyline الزامی است.';
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      displayPath: null,
    };
  }

  let innerPolyline = rawPolyline;
  const wrappedMatch = rawPolyline.match(/^polyline\((.*)\)$/s);
  if (wrappedMatch) {
    innerPolyline = wrappedMatch[1].trim();
  }

  if (!innerPolyline) {
    errors.polyline = 'مقدار داخل polyline(...) نمی‌تواند خالی باشد.';
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      displayPath: null,
    };
  }

  const displayCoordinates = `polyline(${innerPolyline})`;
  const encodedCoordinates = `polyline(${encodeURIComponent(innerPolyline)})`;

  return {
    isValid: true,
    errors: {},
    resolvedPath: `/eta/driving/${encodedCoordinates}`,
    displayPath: `/eta/driving/${displayCoordinates}`,
  };
}
