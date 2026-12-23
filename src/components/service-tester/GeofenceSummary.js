'use client';

import Badge from '@/components/ui/Badge';
import { isGeofenceNotFoundResponse } from '@/lib/geofence-validation';
import { toPersianDigits } from '@/lib/jalali';

function extractBoundaries(body) {
  if (!body || typeof body !== 'object') return [];
  if (Array.isArray(body.value)) return body.value;
  if (Array.isArray(body.data)) return body.data;
  if (
    body.id !== undefined ||
    body.boundary !== undefined ||
    body.meta !== undefined
  ) {
    return [body];
  }
  return [];
}

function GeofenceStagesSummary({ ok, status }) {
  if (!ok) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-2">
        <div>
          <h5 className="text-sm font-semibold text-red-900">خطا در بارگذاری نواحی Geofence</h5>
          <p className="text-xs text-red-800 mt-1">
            عملیات آپلود فایل GeoJSON با کد وضعیت {status ?? '--'} ناموفق بود.
          </p>
        </div>
        <Badge variant="danger">خطای آپلود</Badge>
      </div>
    );
  }

  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-2">
      <div>
        <h5 className="text-sm font-semibold text-emerald-900">نتیجه بارگذاری نواحی Geofence</h5>
        <p className="text-xs text-emerald-800 mt-1">
          فایل نواحی با موفقیت در سرویس Geofence ثبت شد.
        </p>
      </div>
      <Badge variant="success">آپلود موفق</Badge>
    </div>
  );
}

export default function GeofenceSummary({ body, status, ok, mode = 'boundaries' }) {
  if (mode === 'stages') {
    return <GeofenceStagesSummary ok={ok} status={status} />;
  }

  if (mode !== 'boundaries') {
    return null;
  }

  if (isGeofenceNotFoundResponse(status, body)) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-2">
        <div>
          <h5 className="text-sm font-semibold text-amber-900">نتیجه بررسی نقطه Geofence</h5>
          <p className="text-xs text-amber-800 mt-1">
            نقطه داخل هیچ محدوده‌ای نیست.
          </p>
        </div>
        <Badge variant="warning">خارج از محدوده</Badge>
      </div>
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const odataCount = body['odata.count'];
  const items = extractBoundaries(body);

  if (odataCount === undefined && items.length === 0) {
    return null;
  }

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه محدوده‌های Geofence</h5>
        <Badge variant="primary">
          {odataCount !== undefined ? `${toPersianDigits(odataCount)} محدوده` : `${toPersianDigits(items.length)} محدوده`}
        </Badge>
      </div>

      {items.length > 0 && (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pl-1">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">محدوده {toPersianDigits(idx + 1)}</span>
                {item?.id !== undefined && item?.id !== null && (
                  <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded" dir="ltr">
                    id: {String(item.id)}
                  </span>
                )}
              </div>

              {item?.meta !== undefined && item?.meta !== null && (
                <div className="space-y-1">
                  <span className="text-xs font-medium text-slate-500 block">meta:</span>
                  <pre
                    dir="ltr"
                    className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 max-h-24 overflow-auto whitespace-pre-wrap break-all"
                  >
                    {typeof item.meta === 'string'
                      ? item.meta
                      : JSON.stringify(item.meta, null, 2)}
                  </pre>
                </div>
              )}

              {item?.boundary !== undefined && item?.boundary !== null && (
                <div className="space-y-1">
                  <span className="text-xs font-medium text-slate-500 block">boundary:</span>
                  <pre
                    dir="ltr"
                    className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 max-h-32 overflow-auto whitespace-pre-wrap break-all"
                  >
                    {typeof item.boundary === 'string'
                      ? item.boundary
                      : JSON.stringify(item.boundary, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
