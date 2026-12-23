'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

function extractSolutions(body) {
  if (!body || typeof body !== 'object') return [];

  const solutions = [];
  if (Array.isArray(body.value)) {
    body.value.forEach((item) => {
      if (item && typeof item === 'object') {
        if (item.solution && typeof item.solution === 'object') {
          solutions.push(item.solution);
        } else if (Array.isArray(item.routes)) {
          solutions.push(item);
        }
      }
    });
  } else if (body.solution && typeof body.solution === 'object') {
    solutions.push(body.solution);
  } else if (body.data?.solution && typeof body.data.solution === 'object') {
    solutions.push(body.data.solution);
  } else if (Array.isArray(body.routes)) {
    solutions.push(body);
  }

  return solutions;
}

export default function CvrpSummary({ body }) {
  const solutions = extractSolutions(body);
  if (solutions.length === 0) return null;

  const primarySolution = solutions[0];
  const routes = Array.isArray(primarySolution.routes) ? primarySolution.routes : [];

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه راه‌حل CVRP</h5>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="primary">{toPersianDigits(solutions.length)} راه‌حل</Badge>
          <Badge variant="info">{toPersianDigits(routes.length)} خودرو/مسیر</Badge>
        </div>
      </div>

      {(primarySolution.distance !== undefined ||
        primarySolution.completion_time !== undefined ||
        primarySolution.transport_time !== undefined) && (
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono" dir="ltr">
          {primarySolution.distance !== undefined && (
            <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
              distance: {primarySolution.distance}
            </span>
          )}
          {primarySolution.completion_time !== undefined && (
            <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
              completion_time: {primarySolution.completion_time}
            </span>
          )}
          {primarySolution.transport_time !== undefined && (
            <span className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
              transport_time: {primarySolution.transport_time}
            </span>
          )}
        </div>
      )}

      {routes.length > 0 && (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pl-1">
          {routes.map((route, idx) => {
            const activities = Array.isArray(route?.activities) ? route.activities : [];
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    خودرو: {route?.vehicle_id || `#${idx + 1}`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
                    {route?.distance !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        distance: {route.distance}
                      </span>
                    )}
                    {route?.completion_time !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        completion_time: {route.completion_time}
                      </span>
                    )}
                    {route?.transport_time !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        transport_time: {route.transport_time}
                      </span>
                    )}
                  </div>
                </div>

                {activities.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-xs font-medium text-slate-500 block">
                      فعالیت‌ها ({toPersianDigits(activities.length)} مرحله):
                    </span>
                    <div className="flex flex-wrap gap-1.5" dir="ltr">
                      {activities.map((act, actIdx) => (
                        <span
                          key={actIdx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-xs font-mono text-slate-700"
                        >
                          {act?.type || 'step'}
                          {act?.id ? `:${act.id}` : act?.location_id ? `:${act.location_id}` : ''}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {route?.geometry !== undefined && route?.geometry !== null && (
                  <pre
                    dir="ltr"
                    className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 max-h-28 overflow-auto whitespace-pre-wrap break-all"
                  >
                    {typeof route.geometry === 'string'
                      ? route.geometry
                      : JSON.stringify(route.geometry, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
