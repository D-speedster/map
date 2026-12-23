'use client';

import Badge from '@/components/ui/Badge';
import { toPersianDigits } from '@/lib/jalali';

function getMatchCodeMeta(code) {
  if (code === 'Ok') {
    return { label: 'Ok', variant: 'success' };
  }
  if (!code) {
    return null;
  }
  return { label: String(code), variant: 'danger' };
}

export default function MatchSummary({ body }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }

  const hasCode = typeof body.code === 'string' && body.code.length > 0;
  const tracepoints = Array.isArray(body.tracepoints) ? body.tracepoints : null;
  const matchings = Array.isArray(body.matchings) ? body.matchings : null;

  if (!hasCode && !tracepoints && !matchings) {
    return null;
  }

  const codeMeta = hasCode ? getMatchCodeMeta(body.code) : null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-900">خلاصه پاسخ نگاشت مختصات (Match)</h5>
        <div className="flex flex-wrap items-center gap-1.5">
          {codeMeta && <Badge variant={codeMeta.variant}>کد: {codeMeta.label}</Badge>}
          {matchings && <Badge variant="primary">{toPersianDigits(matchings.length)} مسیر تطبیق‌یافته</Badge>}
          {tracepoints && <Badge variant="info">{tracepoints.length} Tracepoint</Badge>}
        </div>
      </div>

      {hasCode && body.code !== 'Ok' && body.message && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {String(body.message)}
        </div>
      )}

      {/* Tracepoints */}
      {tracepoints && tracepoints.length > 0 && (
        <div className="space-y-2">
          <h6 className="text-xs font-semibold text-slate-700">
            نقاط ردیابی (Tracepoints: {tracepoints.length})
          </h6>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pl-1">
            {tracepoints.map((tp, idx) => {
              if (!tp || typeof tp !== 'object') {
                return (
                  <div
                    key={idx}
                    className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-amber-900">نقطه {toPersianDigits(idx + 1)}</span>
                    <Badge variant="warning">تطبیق‌نیافته (null)</Badge>
                  </div>
                );
              }

              return (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      نقطه {toPersianDigits(idx + 1)} {tp.name ? `— ${tp.name}` : ''}
                    </span>
                    <Badge variant="success">تطبیق‌یافته</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
                    {tp.matchings_index !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        matchings_index: {String(tp.matchings_index)}
                      </span>
                    )}
                    {tp.waypoint_index !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        waypoint_index: {String(tp.waypoint_index)}
                      </span>
                    )}
                    {tp.alternatives_count !== undefined && (
                      <span className="bg-slate-100 px-2 py-0.5 rounded">
                        alternatives_count: {String(tp.alternatives_count)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Matchings */}
      {matchings && matchings.length > 0 && (
        <div className="space-y-2">
          <h6 className="text-xs font-semibold text-slate-700">
            مسیرهای تطبیق‌یافته (Matchings: {matchings.length})
          </h6>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pl-1">
            {matchings.map((matching, mIdx) => {
              const legs = Array.isArray(matching?.legs) ? matching.legs : [];
              const legSummaries = legs
                .map((leg) => (typeof leg?.summary === 'string' ? leg.summary.trim() : ''))
                .filter(Boolean);
              const allSteps = legs.flatMap((leg) =>
                Array.isArray(leg?.steps) ? leg.steps : []
              );

              return (
                <div
                  key={mIdx}
                  className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">مسیر #{mIdx + 1}</span>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs" dir="ltr">
                      {matching?.confidence !== undefined && matching?.confidence !== null && (
                        <span className="bg-sky-50 text-sky-800 border border-sky-200 px-2 py-0.5 rounded">
                          confidence: {matching.confidence}
                        </span>
                      )}
                      {matching?.distance !== undefined && matching?.distance !== null && (
                        <span className="bg-slate-100 px-2 py-0.5 rounded">
                          distance: {matching.distance} m
                        </span>
                      )}
                      {matching?.duration !== undefined && matching?.duration !== null && (
                        <span className="bg-slate-100 px-2 py-0.5 rounded">
                          duration: {matching.duration} s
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

                  {legs.length > 0 && (
                    <div className="text-xs text-slate-600">
                      تعداد بخش‌ها (legs): <span className="font-mono font-semibold">{legs.length}</span>
                      {allSteps.length > 0 && (
                        <>
                          {' · '}تعداد گام‌ها (steps):{' '}
                          <span className="font-mono font-semibold">{allSteps.length}</span>
                        </>
                      )}
                    </div>
                  )}

                  {allSteps.length > 0 && (
                    <div className="space-y-1 max-h-40 overflow-y-auto pl-1">
                      {allSteps.map((step, stepIdx) => (
                        <div
                          key={stepIdx}
                          className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs"
                        >
                          <span className="text-slate-800">
                            {stepIdx + 1}. {step?.name || step?.maneuver?.instruction || 'بدون نام'}
                          </span>
                          <span className="font-mono text-slate-600" dir="ltr">
                            {step?.distance !== undefined ? `${step.distance} m` : '--'}
                            {' · '}
                            {step?.duration !== undefined ? `${step.duration} s` : '--'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
