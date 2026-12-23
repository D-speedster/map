'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

function getTspCodeStatus(code) {
  if (code === 'Ok') {
    return { label: 'موفق (Ok)', variant: 'success', message: null };
  }
  if (code === 'NoTrips') {
    return {
      label: 'NoTrips',
      variant: 'danger',
      message: 'مسیری برای سفر پیدا نشد.',
    };
  }
  if (code === 'NotImplemented') {
    return {
      label: 'NotImplemented',
      variant: 'danger',
      message: 'ورودی‌های ارسال‌شده امکان‌پذیر نیستند.',
    };
  }
  return {
    label: code || 'نامشخص',
    variant: 'danger',
    message: 'سرویس با کد خطای غیرمنتظره پاسخ داد.',
  };
}

export default function TspSummary({ body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const hasCode = typeof body.code === 'string';
  const trips = Array.isArray(body.trips) ? body.trips : null;
  const waypoints = Array.isArray(body.waypoints) ? body.waypoints : null;

  if (!hasCode && !trips && !waypoints) {
    return null;
  }

  const codeStatus = hasCode ? getTspCodeStatus(body.code) : null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه پاسخ TSP</h5>
        <div className="flex flex-wrap items-center gap-1.5">
          {codeStatus && <Badge variant={codeStatus.variant}>{codeStatus.label}</Badge>}
          {trips && <Badge variant="primary">{toPersianDigits(trips.length)} مسیر (trips)</Badge>}
          {waypoints && <Badge variant="info">{toPersianDigits(waypoints.length)} نقطه (waypoints)</Badge>}
        </div>
      </div>

      {codeStatus?.message && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {codeStatus.message}
          {body.message ? ` (${body.message})` : ''}
        </div>
      )}

      {/* Trips */}
      {trips && trips.length > 0 && (
        <div className="space-y-2">
          <h6 className="text-xs font-semibold text-slate-700">مسیرهای بهینه (trips)</h6>
          <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
            {trips.map((trip, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">مسیر {toPersianDigits(idx + 1)}</span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
                    {trip?.distance !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        distance: {trip.distance}
                      </span>
                    )}
                    {trip?.duration !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        duration: {trip.duration}
                      </span>
                    )}
                  </div>
                </div>

                {trip?.geometry !== undefined && trip?.geometry !== null && (
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 block">هندسه مسیر (geometry):</span>
                    <pre
                      dir="ltr"
                      className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 max-h-32 overflow-auto whitespace-pre-wrap break-all"
                    >
                      {typeof trip.geometry === 'string'
                        ? trip.geometry
                        : JSON.stringify(trip.geometry, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Waypoints */}
      {waypoints && waypoints.length > 0 && (
        <div className="space-y-2">
          <h6 className="text-xs font-semibold text-slate-700">نقاط مسیر (waypoints)</h6>
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {waypoints.map((wp, idx) => (
              <div
                key={idx}
                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="text-slate-800 font-medium">
                  {wp?.name || `نقطه ${toPersianDigits(idx + 1)}`}
                </span>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-600" dir="ltr">
                  {wp?.waypoint_index !== undefined && (
                    <span>waypoint_index: {wp.waypoint_index}</span>
                  )}
                  {wp?.trips_index !== undefined && (
                    <span>trips_index: {wp.trips_index}</span>
                  )}
                  {Array.isArray(wp?.location) && (
                    <span>[{wp.location.join(', ')}]</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
