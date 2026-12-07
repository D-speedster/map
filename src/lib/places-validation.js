import { PLACES_SUBCATEGORY_SET } from '@/data/placesTypes';

/**
 * قوانین و اعتبارسنجی مشترک سرویس Places (کلاینت و سرور)
 * چهار مسیر رسمی:
 * - GET /places/air-nearest?$filter=...
 * - GET /places/route-nearest?$filter=...
 * - GET /places/count?$filter=...
 * - GET /places/list?$skip=...&$top=...&$filter=...
 */

export const PLACES_MODES = [
  {
    id: 'air-nearest',
    label: 'Air Nearest',
    faLabel: 'نزدیک‌ترین (هوایی)',
    endpoint: '/places/air-nearest',
  },
  {
    id: 'route-nearest',
    label: 'Route Nearest',
    faLabel: 'نزدیک‌ترین (جاده‌ای)',
    endpoint: '/places/route-nearest',
  },
  {
    id: 'count',
    label: 'Count',
    faLabel: 'شمارش مکان‌ها',
    endpoint: '/places/count',
  },
  {
    id: 'list',
    label: 'List',
    faLabel: 'فهرست مکان‌ها',
    endpoint: '/places/list',
  },
];

export const MAX_PLACES_BUFFER = 15000;
export const MAX_PLACES_TOP = 20;

export function getPlacesModeConfig(modeId) {
  return PLACES_MODES.find((m) => m.id === modeId) || null;
}

function parseFiniteNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseStrictInteger(value) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) ? num : null;
}

/**
 * اعتبارسنجی ورودی‌های Places و ساخت Query و مسیر نهایی Endpoint با URLSearchParams
 */
export function validateAndBuildPlacesRequest(input = {}) {
  const modeId = typeof input.modeId === 'string' ? input.modeId.trim() : '';
  const modeConfig = getPlacesModeConfig(modeId);

  if (!modeConfig) {
    return {
      isValid: false,
      errors: { modeId: 'نوع عملیات سرویس Places معتبر نیست.' },
      resolvedPath: null,
      filterString: null,
      modeConfig: null,
    };
  }

  const errors = {};
  const latNum = parseFiniteNumber(input.lat);
  const lonNum = parseFiniteNumber(input.lon);
  const subcategory =
    typeof input.subcategory === 'string' ? input.subcategory.trim() : '';

  if (latNum === null || latNum < -90 || latNum > 90) {
    errors.lat = 'عرض جغرافیایی (lat) باید عددی بین -90 تا 90 باشد.';
  }

  if (lonNum === null || lonNum < -180 || lonNum > 180) {
    errors.lon = 'طول جغرافیایی (lon) باید عددی بین -180 تا 180 باشد.';
  }

  if (!subcategory || !PLACES_SUBCATEGORY_SET.has(subcategory)) {
    errors.subcategory = 'لطفاً یک نوع مکان (subcategory) معتبر از فهرست انتخاب کنید.';
  }

  const needsBuffer = modeId === 'count' || modeId === 'list';
  let bufferNum = null;
  if (needsBuffer) {
    bufferNum = parseFiniteNumber(input.buffer);
    if (bufferNum === null || bufferNum <= 0 || bufferNum > MAX_PLACES_BUFFER) {
      errors.buffer = `شعاع جست‌وجو (buffer) باید عددی بزرگ‌تر از 0 و حداکثر ${MAX_PLACES_BUFFER} باشد.`;
    }
  }

  const isList = modeId === 'list';
  let skipNum = null;
  let topNum = null;
  let sortValue = null;

  if (isList) {
    skipNum = parseStrictInteger(input.skip);
    if (skipNum === null || skipNum < 0) {
      errors.skip = 'تعداد رکوردهای ردشده (skip) باید عدد صحیح نامنفی باشد.';
    }

    topNum = parseStrictInteger(input.top);
    if (topNum === null || topNum < 1 || topNum > MAX_PLACES_TOP) {
      errors.top = `تعداد رکورد (top) باید عدد صحیح بین 1 تا ${MAX_PLACES_TOP} باشد.`;
    }

    if (input.sort === true || input.sort === 'true') {
      sortValue = 'true';
    } else if (input.sort === false || input.sort === 'false') {
      sortValue = 'false';
    } else {
      errors.sort = 'مقدار مرتب‌سازی (sort) باید true یا false باشد.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      filterString: null,
      modeConfig,
    };
  }

  let filterString = `lat eq ${latNum} and lon eq ${lonNum} and subcategory eq ${subcategory}`;
  if (needsBuffer) {
    filterString += ` and buffer eq ${bufferNum}`;
  }
  if (isList) {
    filterString += ` and sort eq ${sortValue}`;
  }

  const searchParams = new URLSearchParams();
  if (isList) {
    searchParams.set('$skip', String(skipNum));
    searchParams.set('$top', String(topNum));
  }
  searchParams.set('$filter', filterString);

  return {
    isValid: true,
    errors: {},
    resolvedPath: `${modeConfig.endpoint}?${searchParams.toString()}`,
    filterString,
    modeConfig,
  };
}
