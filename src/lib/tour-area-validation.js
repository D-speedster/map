/**
 * قوانین و اعتبارسنجی مشترک سرویس Tour Area (محدوده کد پستی)
 * هر سه حالت با متد GET و هدر x-api-key ارسال می‌شوند:
 * - /geo-data/postalcodes/{postalcode}/tour-geom
 * - /geo-data/postalcodes/{postalcode}/tour-bbox
 * - /geo-data/postalcodes/{postalcode}/tour-province
 */

export const TOUR_AREA_MODES = [
  {
    id: 'tour-geom',
    label: 'Tour Geometry',
    faLabel: 'محدوده هندسی گشت پستی',
    template: '/geo-data/postalcodes/{postalcode}/tour-geom',
  },
  {
    id: 'tour-bbox',
    label: 'Tour BBox',
    faLabel: 'محدوده مستطیلی گشت پستی',
    template: '/geo-data/postalcodes/{postalcode}/tour-bbox',
  },
  {
    id: 'tour-province',
    label: 'Tour Province',
    faLabel: 'استان کدپستی',
    template: '/geo-data/postalcodes/{postalcode}/tour-province',
  },
];

export function getTourAreaModeConfig(modeId) {
  return TOUR_AREA_MODES.find((m) => m.id === modeId) || null;
}

/**
 * اعتبارسنجی ورودی‌های Tour Area و ساخت مسیر نهایی Endpoint
 * کد پستی به‌صورت String حفظ می‌شود تا صفر ابتدایی حذف نشود.
 */
export function validateAndBuildTourAreaRequest(input = {}) {
  const modeId = typeof input.modeId === 'string' ? input.modeId.trim() : '';
  const modeConfig = getTourAreaModeConfig(modeId);

  if (!modeConfig) {
    return {
      isValid: false,
      errors: { modeId: 'نوع درخواست Tour Area معتبر نیست.' },
      resolvedPath: null,
      modeConfig: null,
    };
  }

  const errors = {};
  const postalcode =
    typeof input.postalcode === 'string' ? input.postalcode.trim() : '';

  if (!postalcode) {
    errors.postalcode = 'وارد کردن کد پستی ۱۰ رقمی الزامی است.';
  } else if (!/^[0-9]{10}$/.test(postalcode)) {
    errors.postalcode =
      'کد پستی باید دقیقاً ۱۰ رقم انگلیسی (۰ تا ۹) باشد.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      resolvedPath: null,
      modeConfig,
    };
  }

  return {
    isValid: true,
    errors: {},
    resolvedPath: modeConfig.template.replace('{postalcode}', postalcode),
    modeConfig,
  };
}
