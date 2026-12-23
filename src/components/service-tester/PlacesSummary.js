'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

function PlaceCard({ item, index }) {
  if (!item || typeof item !== 'object') return null;

  const locationParts = [
    item.province && `استان: ${item.province}`,
    item.county && `شهرستان: ${item.county}`,
    item.district && `بخش: ${item.district}`,
    item.city && `شهر: ${item.city}`,
    item.region && `منطقه: ${item.region}`,
    item.neighborhood && `محله: ${item.neighborhood}`,
    item.village && `روستا: ${item.village}`,
  ].filter(Boolean);

  const distanceAmount =
    item.distance && typeof item.distance === 'object' ? item.distance.amount : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">
          {item.name || (index !== undefined ? `مکان ${toPersianDigits(index + 1)} (بدون نام)` : 'بدون نام')}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {item.subcategory && <Badge variant="primary">{item.subcategory}</Badge>}
          {item.type && <Badge variant="info">{item.type}</Badge>}
          {distanceAmount !== null && distanceAmount !== undefined && (
            <Badge variant="success">{toPersianDigits(distanceAmount)} متر</Badge>
          )}
        </div>
      </div>

      {item.address && (
        <p className="text-xs text-slate-700 leading-relaxed">{item.address}</p>
      )}

      {locationParts.length > 0 && (
        <p className="text-xs text-slate-500">{locationParts.join(' | ')}</p>
      )}
    </div>
  );
}

export default function PlacesSummary({ body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  // حالت count: { data: { count: number } }
  if (body.data && typeof body.data === 'object' && body.data.count !== undefined) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between">
        <h5 className="text-sm font-semibold text-slate-900">تعداد مکان‌های یافت‌شده</h5>
        <Badge variant="success">{toPersianDigits(body.data.count)} مکان</Badge>
      </div>
    );
  }

  // حالت list: { "odata.count": number, value: [...] }
  if (Array.isArray(body.value)) {
    const odataCount = body['odata.count'];
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h5 className="text-sm font-semibold text-slate-900">خلاصه فهرست مکان‌ها</h5>
          <Badge variant="primary">
            {odataCount !== undefined ? `${toPersianDigits(odataCount)} نتیجه` : `${toPersianDigits(body.value.length)} نتیجه`}
          </Badge>
        </div>

        {body.value.length === 0 ? (
          <p className="text-xs text-slate-500">هیچ مکانی با این فیلتر یافت نشد.</p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
            {body.value.map((item, idx) => (
              <PlaceCard key={idx} item={item} index={idx} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // حالت air-nearest / route-nearest: { data: { ... } }
  if (body.data && typeof body.data === 'object' && !Array.isArray(body.data)) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه نزدیک‌ترین مکان</h5>
        <PlaceCard item={body.data} />
      </div>
    );
  }

  return null;
}
