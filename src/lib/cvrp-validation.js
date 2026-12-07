/**
 * قوانین و اعتبارسنجی مشترک سرویس CVRP (بهینه‌سازی ناوگان)
 * Endpoint رسمی: POST /route-optimization/cvrp
 * ترتیب مختصات در آدرس‌ها: [longitude, latitude]
 */

const TIME_HH_MM_SS_REGEX = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

function parseFiniteNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseCoordinate(value, min, max) {
  const num = parseFiniteNumber(value);
  return num !== null && num >= min && num <= max ? num : null;
}

function parseNumberArray(raw) {
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    const nums = raw.map((item) => parseFiniteNumber(item));
    return nums.every((n) => n !== null && n >= 0) ? nums : null;
  }
  if (typeof raw === 'string') {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length === 0) return null;
    const nums = parts.map((p) => parseFiniteNumber(p));
    return nums.every((n) => n !== null && n >= 0) ? nums : null;
  }
  return null;
}

function validateAddress(address, prefix, label, errors) {
  const locationId =
    typeof address?.location_id === 'string' ? address.location_id.trim() : '';
  const type = typeof address?.type === 'string' ? address.type.trim() : '';

  const rawCoords = Array.isArray(address?.coordinates)
    ? address.coordinates
    : [address?.lon, address?.lat];

  const lon = parseCoordinate(rawCoords[0], -180, 180);
  const lat = parseCoordinate(rawCoords[1], -90, 90);

  if (!locationId) {
    errors[`${prefix}_location_id`] = `شناسه مکان (location_id) در ${label} الزامی است.`;
  }
  if (!type) {
    errors[`${prefix}_type`] = `نوع آدرس (type) در ${label} الزامی است.`;
  }
  if (lon === null) {
    errors[`${prefix}_lon`] = `طول جغرافیایی (longitude) در ${label} باید بین -180 تا 180 باشد.`;
  }
  if (lat === null) {
    errors[`${prefix}_lat`] = `عرض جغرافیایی (latitude) در ${label} باید بین -90 تا 90 باشد.`;
  }

  if (!locationId || !type || lon === null || lat === null) {
    return null;
  }

  return {
    location_id: locationId,
    type,
    coordinates: [lon, lat],
  };
}

/**
 * اعتبارسنجی ورودی‌های CVRP و ساخت بدنه JSON نهایی مطابق مستندات
 */
export function validateAndBuildCvrpPayload(input = {}) {
  const errors = {};

  // 1. Vehicle Types
  const rawVehicleTypes = Array.isArray(input.vehicle_types) ? input.vehicle_types : [];
  if (rawVehicleTypes.length === 0) {
    errors.vehicle_types = 'حداقل یک نوع خودرو (vehicle_type) الزامی است.';
  }

  const vehicleTypeIds = new Set();
  const normalizedVehicleTypes = [];

  rawVehicleTypes.forEach((vt, index) => {
    const typeId = typeof vt?.type_id === 'string' ? vt.type_id.trim() : '';
    const capacity = parseNumberArray(vt?.capacity);

    if (!typeId) {
      errors[`vt_${index}_type_id`] = `شناسه نوع خودرو (type_id) ردیف ${index + 1} الزامی است.`;
    } else {
      vehicleTypeIds.add(typeId);
    }

    if (!capacity) {
      errors[`vt_${index}_capacity`] = `ظرفیت (capacity) نوع خودرو ردیف ${index + 1} باید آرایه‌ای از اعداد نامنفی باشد.`;
    }

    if (typeId && capacity) {
      normalizedVehicleTypes.push({ type_id: typeId, capacity });
    }
  });

  // 2. Vehicles
  const rawVehicles = Array.isArray(input.vehicles) ? input.vehicles : [];
  if (rawVehicles.length === 0) {
    errors.vehicles = 'حداقل یک خودرو (vehicle) الزامی است.';
  }

  const normalizedVehicles = [];
  rawVehicles.forEach((v, index) => {
    const vehicleId = typeof v?.vehicle_id === 'string' ? v.vehicle_id.trim() : '';
    const earliestStart =
      typeof v?.earliest_start === 'string' ? v.earliest_start.trim() : '';
    const latestEnd =
      typeof v?.latest_end === 'string' ? v.latest_end.trim() : '';
    const typeId = typeof v?.type_id === 'string' ? v.type_id.trim() : '';

    if (!vehicleId) {
      errors[`v_${index}_vehicle_id`] = `شناسه خودرو (vehicle_id) ردیف ${index + 1} الزامی است.`;
    }
    if (!TIME_HH_MM_SS_REGEX.test(earliestStart)) {
      errors[`v_${index}_earliest_start`] = `ساعت شروع (earliest_start) خودرو ${index + 1} باید در قالب HH:mm:ss باشد.`;
    }
    if (!TIME_HH_MM_SS_REGEX.test(latestEnd)) {
      errors[`v_${index}_latest_end`] = `ساعت پایان (latest_end) خودرو ${index + 1} باید در قالب HH:mm:ss باشد.`;
    }
    if (!typeId) {
      errors[`v_${index}_type_id`] = `نوع خودرو (type_id) برای خودرو ${index + 1} الزامی است.`;
    } else if (vehicleTypeIds.size > 0 && !vehicleTypeIds.has(typeId)) {
      errors[`v_${index}_type_id`] = `نوع خودرو "${typeId}" در فهرست vehicle_types تعریف نشده است.`;
    }
    if (typeof v?.return_to_depot !== 'boolean') {
      errors[`v_${index}_return_to_depot`] = `مقدار return_to_depot خودرو ${index + 1} باید Boolean باشد.`;
    }

    const startAddress = validateAddress(
      v?.start_address,
      `v_${index}_address`,
      `خودرو ${index + 1}`,
      errors
    );

    if (
      vehicleId &&
      TIME_HH_MM_SS_REGEX.test(earliestStart) &&
      TIME_HH_MM_SS_REGEX.test(latestEnd) &&
      typeId &&
      vehicleTypeIds.has(typeId) &&
      typeof v?.return_to_depot === 'boolean' &&
      startAddress
    ) {
      normalizedVehicles.push({
        vehicle_id: vehicleId,
        earliest_start: earliestStart,
        latest_end: latestEnd,
        start_address: startAddress,
        type_id: typeId,
        return_to_depot: v.return_to_depot,
      });
    }
  });

  // 3. Services
  const rawServices = Array.isArray(input.services) ? input.services : [];
  if (rawServices.length === 0) {
    errors.services = 'حداقل یک سفارش (service) الزامی است.';
  }

  const normalizedServices = [];
  rawServices.forEach((svc, index) => {
    const id = typeof svc?.id === 'string' ? svc.id.trim() : '';
    const name = typeof svc?.name === 'string' ? svc.name.trim() : '';
    const duration = parseFiniteNumber(svc?.duration);
    const size = parseNumberArray(svc?.size);

    if (!id) {
      errors[`s_${index}_id`] = `شناسه سفارش (id) ردیف ${index + 1} الزامی است.`;
    }
    if (!name) {
      errors[`s_${index}_name`] = `نام سفارش (name) ردیف ${index + 1} الزامی است.`;
    }
    if (duration === null || duration < 0) {
      errors[`s_${index}_duration`] = `مدت زمان (duration) سفارش ${index + 1} باید عدد نامنفی باشد.`;
    }
    if (!size) {
      errors[`s_${index}_size`] = `اندازه (size) سفارش ${index + 1} باید آرایه‌ای از اعداد نامنفی باشد.`;
    }

    const address = validateAddress(
      svc?.address,
      `s_${index}_address`,
      `سفارش ${index + 1}`,
      errors
    );

    if (id && name && duration !== null && duration >= 0 && size && address) {
      normalizedServices.push({
        id,
        name,
        duration,
        address,
        size,
      });
    }
  });

  if (Object.keys(errors).length > 0) {
    return {
      isValid: false,
      errors,
      payload: null,
    };
  }

  return {
    isValid: true,
    errors: {},
    payload: {
      vehicles: normalizedVehicles,
      vehicle_types: normalizedVehicleTypes,
      services: normalizedServices,
    },
  };
}
