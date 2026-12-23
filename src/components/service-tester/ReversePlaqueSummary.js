'use client';

import Badge from '@/components/ui/Badge';

const TEXT_FIELDS = [
  { key: 'address', label: 'نشانی کامل (address)' },
  { key: 'postal_address', label: 'نشانی پستی (postal_address)' },
  { key: 'address_compact', label: 'نشانی خلاصه (address_compact)' },
  { key: 'primary', label: 'معبر اصلی (primary)' },
  { key: 'last', label: 'بخش انتهایی (last)' },
  { key: 'name', label: 'نام (name)' },
  { key: 'poi', label: 'نقطه شاخص (poi)' },
  { key: 'postal_code', label: 'کد پستی (postal_code)', ltr: true },
  { key: 'country', label: 'کشور (country)' },
  { key: 'province', label: 'استان (province)' },
  { key: 'county', label: 'شهرستان (county)' },
  { key: 'rural_district', label: 'دهستان (rural_district)' },
  { key: 'city', label: 'شهر (city)' },
  { key: 'village', label: 'روستا (village)' },
  { key: 'region', label: 'منطقه (region)' },
  { key: 'neighborhood', label: 'محله (neighborhood)' },
];

function hasValue(val) {
  return val !== undefined && val !== null && val !== '';
}

function formatValue(val) {
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return String(val);
}

export default function ReversePlaqueSummary({ body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const hasPlaque = hasValue(body.plaque);
  const presentTextFields = TEXT_FIELDS.filter(({ key }) => hasValue(body[key]));

  const geomObj = body.geom && typeof body.geom === 'object' ? body.geom : null;
  const geomType = hasValue(body.type)
    ? body.type
    : geomObj && hasValue(geomObj.type)
    ? geomObj.type
    : null;
  const geomCoordinates = hasValue(body.coordinates)
    ? body.coordinates
    : geomObj && hasValue(geomObj.coordinates)
    ? geomObj.coordinates
    : null;
  const hasRawGeom = hasValue(body.geom);

  if (!hasPlaque && presentTextFields.length === 0 && !hasRawGeom && !geomType && !geomCoordinates) {
    return null;
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه پاسخ آدرسیابی پلاکدار</h5>
        {hasPlaque && (
          <Badge variant="success">
            پلاک: {formatValue(body.plaque)}
          </Badge>
        )}
      </div>

      {hasPlaque && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-emerald-900">شماره پلاک (plaque)</span>
          <span className="text-sm font-semibold font-mono text-emerald-800" dir="ltr">
            {formatValue(body.plaque)}
          </span>
        </div>
      )}

      {presentTextFields.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {presentTextFields.map(({ key, label, ltr }) => (
            <div key={key} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-xs font-medium text-slate-500 shrink-0">{label}</span>
              <span
                className={`text-xs text-slate-900 break-words ${ltr ? 'font-mono' : ''}`}
                dir={ltr ? 'ltr' : undefined}
              >
                {formatValue(body[key])}
              </span>
            </div>
          ))}
        </div>
      )}

      {(hasRawGeom || geomType || geomCoordinates) && (
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
          <span className="text-xs font-semibold text-slate-600 block">اطلاعات هندسی (Geometry)</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {geomType && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">type:</span>
                <span className="font-mono text-slate-800" dir="ltr">
                  {formatValue(geomType)}
                </span>
              </div>
            )}
            {geomCoordinates && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">coordinates:</span>
                <span className="font-mono text-slate-800 break-all" dir="ltr">
                  {formatValue(geomCoordinates)}
                </span>
              </div>
            )}
          </div>
          {hasRawGeom && (
            <p className="text-xs font-mono text-slate-500 break-all" dir="ltr">
              geom: {formatValue(body.geom)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
