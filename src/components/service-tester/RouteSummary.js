'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

function getRouteCodeMeta(code) {
  if (code === 'Ok') {
    return { label: 'Ok', variant: 'success' };
  }
  if (!code) {
    return null;
  }
  return { label: String(code), variant: 'danger' };
}

export default function RouteSummary({ body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const hasCode = typeof body.code === 'string' && body.code.length > 0;
  const routes = Array.isArray(body.routes) ? body.routes : null;
  const waypoints = Array.isArray(body.waypoints) ? body.waypoints : null;

  if (!hasCode && !routes && !waypoints) {
    return null;
  }

  const codeMeta = hasCode ? getRouteCodeMeta(body.code) : null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه پاسخ مسیریابی (Route)</h5>
        <div className="flex flex-wrap items-center gap-1.5">
          {codeMeta && <Badge variant={codeMeta.variant}>کد: {codeMeta.label}</Badge>}
          {routes && <Badge variant="primary">{toPersianDigits(routes.length)} مسیر پیشنهادی</Badge>}
          {waypoints && <Badge variant="info">{waypoints.length} Waypoint</Badge>}
        </div>
      </div>

      {hasCode && body.code !== 'Ok' && body.message && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {String(body.message)}
        </div>
      )}

      {/* Routes */}
      {routes && routes.length > 0 && (
        <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
          {routes.map((route, routeIdx) => {
            const legs = Array.isArray(route?.legs) ? route.legs : [];
            const allSteps = legs.flatMap((leg) =>
              Array.isArray(leg?.steps) ? leg.steps : []
            );
            const legSummaries = legs
              .map((leg) => (typeof leg?.summary === 'string' ? leg.summary.trim() : ''))
              .filter(Boolean);

            return (
              <div
                key={routeIdx}
                className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">مسیر #{routeIdx + 1}</span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
                    {route?.distance !== undefined && route?.distance !== null && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        distance: {route.distance} m
                      </span>
                    )}
                    {route?.duration !== undefined && route?.duration !== null && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        duration: {route.duration} s
                      </span>
                    )}
                  </div>
                </div>

                {legSummaries.length > 0 && (
                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
                    <span className="font-medium text-slate-500">خلاصه مسیر: </span>
                    <span>{legSummaries.join(' | ')}</span>
                  </div>
                )}

                {allSteps.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-600">
                      گام‌های مسیر ({toPersianDigits(allSteps.length)} گام):
                    </div>
                    <div className="space-y-1 max-h-40 overflow-y-auto pl-1">
                      {allSteps.map((step, stepIdx) => (
                        <div
                          key={stepIdx}
                          className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs"
                        >
                          <span className="text-slate-800">
                            {stepIdx + 1}. {step?.name || step?.maneuver?.instruction || 'بدون نام'}
                            {step?.maneuver?.type ? (
                              <span className="text-slate-500 font-mono mr-1.5" dir="ltr">
                                ({step.maneuver.type}
                                {step.maneuver.modifier ? `/${step.maneuver.modifier}` : ''})
                              </span>
                            ) : null}
                          </span>
                          <span className="font-mono text-slate-600" dir="ltr">
                            {step?.distance !== undefined ? `${step.distance} m` : '--'}
                            {' · '}
                            {step?.duration !== undefined ? `${step.duration} s` : '--'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Waypoints */}
      {waypoints && waypoints.length > 0 && (
        <div className="space-y-1.5">
          <h6 className="text-xs font-semibold text-slate-700">نقاط مسیر (Waypoints)</h6>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pl-1">
            {waypoints.map((wp, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
              >
                <span className="text-slate-800 truncate">
                  {toPersianDigits(idx + 1)}. {wp?.name ? wp.name : 'بدون نام'}
                </span>
                {Array.isArray(wp?.location) && wp.location.length >= 2 && (
                  <span className="font-mono text-slate-600 shrink-0" dir="ltr">
                    {wp.location[0]}, {wp.location[1]}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
