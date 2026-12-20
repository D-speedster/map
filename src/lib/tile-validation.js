/**
 * قراردادها و اعتبارسنجی مشترک سرویس Tile (کلاینت و سرور)
 */

export const TILE_METHODS = [
  {
    id: 'raster-wms',
    group: 'Raster',
    label: 'Raster WMS',
    shortLabel: 'WMS',
    type: 'wms',
    template: '/shiveh/',
  },
  {
    id: 'raster-tms',
    group: 'Raster',
    label: 'Raster TMS',
    shortLabel: 'TMS',
    type: 'xyz',
    template: '/shiveh/tms/1.0.0/Shiveh:Shiveh@EPSG:3857@png/{z}/{x}/{y}.png/',
  },
  {
    id: 'raster-xyz',
    group: 'Raster',
    label: 'Raster XYZ',
    shortLabel: 'XYZ',
    type: 'xyz',
    template: '/shiveh/xyz/1.0.0/Shiveh:Shiveh@EPSG:3857@png/{z}/{x}/{y}.png',
  },
  {
    id: 'vector-tms',
    group: 'Vector',
    label: 'Vector TMS',
    shortLabel: 'TMS',
    type: 'xyz',
    template: '/vector/tms/1.0.0/Shiveh:Vector@EPSG:3857@pbf/{z}/{x}/{y}.pbf',
  },
  {
    id: 'vector-xyz',
    group: 'Vector',
    label: 'Vector XYZ',
    shortLabel: 'XYZ',
    type: 'xyz',
    template: '/vector/xyz/1.0.0/Shiveh:Vector@EPSG:900913@pbf/{z}/{x}/{y}.pbf',
  },
  {
    id: 'vector-mobile',
    group: 'Vector',
    label: 'Vector Mobile',
    shortLabel: 'Mobile',
    type: 'xyz',
    template: '/vector/mobile/1.0.0/Shiveh:Vector@EPSG:900913@pbf/{z}/{x}/{y}.pbf',
  },
];

export function tileLocation(input) {
  const { methodConfig, isValid } = validateAndBuildTileRequest(input);
  if (!isValid || !['TMS', 'XYZ'].includes(methodConfig.shortLabel)) return null;
  const z = Number(input.z);
  const x = Number(input.x);
  const y = Number(input.y);
  const size = 2 ** z;
  const oppositeY = size - 1 - y;
  const row = methodConfig.shortLabel === 'TMS' ? oppositeY : y;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (row + 0.5) / size))) * 180 / Math.PI;
  const lon = (x + 0.5) / size * 360 - 180;
  return { label: methodConfig.label, z, x, y, oppositeY, lat, lon };
}

export function tehranSample(methodId) {
  // TMS counts rows from the south, XYZ from the north.
  return { z: '12', x: '2632', y: methodId.endsWith('-tms') ? '2483' : '1612' };
}

export const WMS_DEFAULTS = {
  srs: 'EPSG:3857',
  format: 'image/png',
  layers: 'Shiveh:Shiveh',
  bbox: '',
  service: 'WMS',
  version: '1.1',
  request: 'GetMap',
  width: '256',
  height: '256',
};

export function getTileMethodConfig(methodId) {
  return TILE_METHODS.find((m) => m.id === methodId) || null;
}

function parseStrictInteger(value) {
  if (value === '' || value === null || value === undefined) return null;
  const str = String(value).trim();
  if (!/^-?\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) ? num : null;
}

function parsePositiveInteger(value) {
  const num = parseStrictInteger(value);
  return num !== null && num > 0 ? num : null;
}

/**
 * اعتبارسنجی پارامترهای Tile و ساخت مسیر نهایی Endpoint
 */
export function validateAndBuildTileRequest(input = {}) {
  const errors = {};
  const methodId = typeof input.methodId === 'string' ? input.methodId.trim() : '';
  const methodConfig = getTileMethodConfig(methodId);

  if (!methodConfig) {
    return {
      isValid: false,
      errors: { methodId: 'روش درخواست Tile معتبر نیست.' },
      resolvedPath: null,
      methodConfig: null,
    };
  }

  if (methodConfig.type === 'xyz') {
    const z = parseStrictInteger(input.z);
    const x = parseStrictInteger(input.x);
    const y = parseStrictInteger(input.y);

    if (z === null || z < 0 || z > 20) {
      errors.z = 'مقدار z باید عدد صحیح بین 0 تا 20 باشد.';
    }

    if (x === null || x < 0) {
      errors.x = 'مقدار x باید عدد صحیح غیرمنفی باشد.';
    }

    if (y === null || y < 0) {
      errors.y = 'مقدار y باید عدد صحیح غیرمنفی باشد.';
    }

    if (z !== null && z >= 0 && z <= 20) {
      const maxCoord = Math.pow(2, z);
      if (x !== null && x >= 0 && x >= maxCoord) {
        errors.x = `برای z=${z}، مقدار x باید کوچک‌تر از ${maxCoord} باشد (0 <= x < 2^z).`;
      }
      if (y !== null && y >= 0 && y >= maxCoord) {
        errors.y = `برای z=${z}، مقدار y باید کوچک‌تر از ${maxCoord} باشد (0 <= y < 2^z).`;
      }
    }

    if (Object.keys(errors).length > 0) {
      return { isValid: false, errors, resolvedPath: null, methodConfig };
    }

    const resolvedPath = methodConfig.template
      .replace('{z}', String(z))
      .replace('{x}', String(x))
      .replace('{y}', String(y));

    return { isValid: true, errors: {}, resolvedPath, methodConfig };
  }

  // WMS
  const srs = String(input.srs ?? WMS_DEFAULTS.srs).trim();
  const format = String(input.format ?? WMS_DEFAULTS.format).trim();
  const layers = String(input.layers ?? WMS_DEFAULTS.layers).trim();
  const bbox = String(input.bbox ?? '').trim();
  const service = String(input.service ?? WMS_DEFAULTS.service).trim();
  const version = String(input.version ?? WMS_DEFAULTS.version).trim();
  const request = String(input.request ?? WMS_DEFAULTS.request).trim();
  const width = parsePositiveInteger(input.width ?? WMS_DEFAULTS.width);
  const height = parsePositiveInteger(input.height ?? WMS_DEFAULTS.height);

  if (!bbox) {
    errors.bbox = 'مقدار BBOX برای درخواست WMS الزامی است.';
  }
  if (!srs) errors.srs = 'مقدار SRS الزامی است.';
  if (!format) errors.format = 'مقدار Format الزامی است.';
  if (!layers) errors.layers = 'مقدار Layers الزامی است.';
  if (!service) errors.service = 'مقدار Service الزامی است.';
  if (!version) errors.version = 'مقدار Version الزامی است.';
  if (!request) errors.request = 'مقدار Request الزامی است.';
  if (width === null) errors.width = 'عرض (width) باید عدد صحیح مثبت باشد.';
  if (height === null) errors.height = 'ارتفاع (height) باید عدد صحیح مثبت باشد.';

  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors, resolvedPath: null, methodConfig };
  }

  const query = new URLSearchParams({
    srs,
    format,
    layers,
    bbox,
    service,
    version,
    request,
    width: String(width),
    height: String(height),
  });

  const resolvedPath = `${methodConfig.template}?${query.toString()}`;
  return { isValid: true, errors: {}, resolvedPath, methodConfig };
}
