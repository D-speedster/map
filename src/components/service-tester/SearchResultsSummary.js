'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

const SEARCH_RESULT_FIELDS = [
  'address',
  'Title',
  'Province',
  'county',
  'district',
  'city',
  'region',
  'neighborhood',
  'type',
  'Fclass',
  'geom',
];

function extractSearchResults(body) {
  if (!body || typeof body !== 'object') return [];

  const candidates = Array.isArray(body)
    ? body
    : Array.isArray(body.value)
    ? body.value
    : Array.isArray(body.results)
    ? body.results
    : Array.isArray(body.data)
    ? body.data
    : [];

  return candidates.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      SEARCH_RESULT_FIELDS.some((field) => item[field] !== undefined && item[field] !== null)
  );
}

function formatGeom(geom) {
  if (!geom) return null;
  if (typeof geom === 'string') return geom;
  if (Array.isArray(geom.coordinates)) {
    return `${geom.type || 'Geometry'}: ${JSON.stringify(geom.coordinates)}`;
  }
  return JSON.stringify(geom);
}

export default function SearchResultsSummary({ body }) {
  const results = extractSearchResults(body);
  if (results.length === 0) return null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه نتایج جست‌وجو</h5>
        <Badge variant="primary">{toPersianDigits(results.length)} نتیجه</Badge>
      </div>

      <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
        {results.map((item, idx) => {
          const locationParts = [
            item.Province && `استان: ${item.Province}`,
            item.county && `شهرستان: ${item.county}`,
            item.city && `شهر: ${item.city}`,
            item.district && `بخش: ${item.district}`,
            item.region && `منطقه: ${item.region}`,
            item.neighborhood && `محله: ${item.neighborhood}`,
          ].filter(Boolean);

          const geomText = formatGeom(item.geom);

          return (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {item.Title || `نتیجه ${toPersianDigits(idx + 1)}`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.type && <Badge variant="info">{item.type}</Badge>}
                  {item.Fclass && <Badge variant="default">{item.Fclass}</Badge>}
                </div>
              </div>

              {item.address && (
                <p className="text-xs text-slate-700 leading-relaxed">{item.address}</p>
              )}

              {locationParts.length > 0 && (
                <p className="text-xs text-slate-500">{locationParts.join(' | ')}</p>
              )}

              {geomText && (
                <p className="text-xs font-mono text-slate-500 truncate" dir="ltr">
                  {geomText}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
