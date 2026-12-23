'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  MATCH_ANNOTATION_PARTS,
  MATCH_ENDPOINT_PREFIX,
  MATCH_GAPS_OPTIONS,
  MATCH_GEOMETRIES_OPTIONS,
  validateAndBuildMatchRequest,
} from '@/lib/match-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_POINTS = () => [
  { lon: '', lat: '' },
  { lon: '', lat: '' },
];

export default function MatchServiceForm({ loading, hasToken, onSubmit }) {
  const [points, setPoints] = useState(INITIAL_POINTS);
  const [steps, setSteps] = useState('');
  const [geometries, setGeometries] = useState('');
  const [annotationsMode, setAnnotationsMode] = useState(''); // '' | 'true' | 'false' | 'custom'
  const [annotationParts, setAnnotationParts] = useState([]);
  const [timestamps, setTimestamps] = useState('');
  const [radiuses, setRadiuses] = useState('');
  const [gaps, setGaps] = useState('');
  const [tidy, setTidy] = useState('');
  const [waypoints, setWaypoints] = useState('');
  const [errors, setErrors] = useState({});

  const resolvedAnnotations = useMemo(() => {
    if (annotationsMode === 'true' || annotationsMode === 'false') {
      return annotationsMode;
    }
    if (annotationsMode === 'custom' && annotationParts.length > 0) {
      return annotationParts.join(',');
    }
    return '';
  }, [annotationsMode, annotationParts]);

  const endpointPreview = useMemo(() => {
    const hasAnyValue = points.some((p) => p.lon.trim() || p.lat.trim());
    const coordPart = hasAnyValue
      ? points
          .map((p) => `${p.lon.trim() || '{lon}'},${p.lat.trim() || '{lat}'}`)
          .join(';')
      : '{lon1},{lat1};{lon2},{lat2}';

    const query = new URLSearchParams();
    if (steps) query.set('steps', steps);
    if (geometries) query.set('geometries', geometries);
    if (resolvedAnnotations) query.set('annotations', resolvedAnnotations);
    if (timestamps.trim()) query.set('timestamps', timestamps.trim());
    if (radiuses.trim()) query.set('radiuses', radiuses.trim());
    if (gaps) query.set('gaps', gaps);
    if (tidy) query.set('tidy', tidy);
    if (waypoints.trim()) query.set('waypoints', waypoints.trim());

    const qs = query.toString();
    return `${MATCH_ENDPOINT_PREFIX}/${coordPart}${qs ? `?${qs}` : ''}`;
  }, [points, steps, geometries, resolvedAnnotations, timestamps, radiuses, gaps, tidy, waypoints]);

  const handlePointChange = (index, field, value) => {
    setPoints((prev) =>
      prev.map((point, idx) => (idx === index ? { ...point, [field]: value } : point))
    );
    const errorKey = `point_${index}_${field}`;
    if (errors[errorKey] || errors.points) {
      setErrors((prev) => ({
        ...prev,
        [errorKey]: undefined,
        points: undefined,
      }));
    }
  };

  const handleAddPoint = () => {
    setPoints((prev) => [...prev, { lon: '', lat: '' }]);
    if (errors.points) {
      setErrors((prev) => ({ ...prev, points: undefined }));
    }
  };

  const handleRemovePoint = (index) => {
    if (points.length <= 2) return;
    setPoints((prev) => prev.filter((_, idx) => idx !== index));
    setErrors({});
  };

  const handleMovePoint = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= points.length) return;
    setPoints((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
    setErrors({});
  };

  const handleToggleAnnotationPart = (part) => {
    setAnnotationParts((prev) =>
      prev.includes(part) ? prev.filter((item) => item !== part) : [...prev, part]
    );
    if (errors.annotations) {
      setErrors((prev) => ({ ...prev, annotations: undefined }));
    }
  };

  const handleReset = () => {
    setPoints(INITIAL_POINTS());
    setSteps('');
    setGeometries('');
    setAnnotationsMode('');
    setAnnotationParts([]);
    setTimestamps('');
    setRadiuses('');
    setGaps('');
    setTidy('');
    setWaypoints('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      points,
      ...(steps ? { steps } : {}),
      ...(geometries ? { geometries } : {}),
      ...(resolvedAnnotations ? { annotations: resolvedAnnotations } : {}),
      ...(timestamps.trim() ? { timestamps: timestamps.trim() } : {}),
      ...(radiuses.trim() ? { radiuses: radiuses.trim() } : {}),
      ...(gaps ? { gaps } : {}),
      ...(tidy ? { tidy } : {}),
      ...(waypoints.trim() ? { waypoints: waypoints.trim() } : {}),
    };

    const validation = validateAndBuildMatchRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Coordinate Points */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            نقاط GPS (حداقل ۲ نقطه با ترتیب <span className="font-mono" dir="ltr">longitude,latitude</span>)
            <span className="text-red-500 mr-1">*</span>
          </span>
          <button
            type="button"
            onClick={handleAddPoint}
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            + افزودن نقطه
          </button>
        </div>

        {errors.points && <p className="text-xs text-red-600">{errors.points}</p>}

        <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
          {points.map((point, index) => {
            const lonErr = errors[`point_${index}_lon`];
            const latErr = errors[`point_${index}_lat`];
            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    نقطه {toPersianDigits(index + 1)} (اندیس {index})
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => handleMovePoint(index, -1)}
                      className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-slate-600 disabled:opacity-40"
                      title="انتقال به بالا"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={index === points.length - 1}
                      onClick={() => handleMovePoint(index, 1)}
                      className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-slate-600 disabled:opacity-40"
                      title="انتقال به پایین"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={points.length <= 2}
                      onClick={() => handleRemovePoint(index)}
                      className="px-2 py-0.5 rounded border border-red-200 bg-red-50 text-red-600 disabled:opacity-40"
                    >
                      حذف
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={point.lon}
                      onChange={(e) => handlePointChange(index, 'lon', e.target.value)}
                      placeholder="Longitude (e.g. 51.422681)"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        lonErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {lonErr && <p className="text-xs text-red-600 mt-1">{lonErr}</p>}
                  </div>
                  <div>
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={point.lat}
                      onChange={(e) => handlePointChange(index, 'lat', e.target.value)}
                      placeholder="Latitude (e.g. 35.732485)"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        latErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {latErr && <p className="text-xs text-red-600 mt-1">{latErr}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Parameters */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
        <span className="text-xs font-semibold text-slate-700 block">
          پارامترهای اختیاری (Query Parameters)
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="match-steps" className="text-xs font-medium text-slate-600 block mb-1">
              steps
            </label>
            <select
              id="match-steps"
              dir="ltr"
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          </div>

          <div>
            <label htmlFor="match-geometries" className="text-xs font-medium text-slate-600 block mb-1">
              geometries
            </label>
            <select
              id="match-geometries"
              dir="ltr"
              value={geometries}
              onChange={(e) => setGeometries(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              {MATCH_GEOMETRIES_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-gaps" className="text-xs font-medium text-slate-600 block mb-1">
              gaps
            </label>
            <select
              id="match-gaps"
              dir="ltr"
              value={gaps}
              onChange={(e) => setGaps(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              {MATCH_GAPS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="match-tidy" className="text-xs font-medium text-slate-600 block mb-1">
              tidy
            </label>
            <select
              id="match-tidy"
              dir="ltr"
              value={tidy}
              onChange={(e) => setTidy(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          </div>
        </div>

        {/* Annotations */}
        <div className="space-y-1.5">
          <label htmlFor="match-annotations" className="text-xs font-medium text-slate-600 block">
            annotations
          </label>
          <select
            id="match-annotations"
            dir="ltr"
            value={annotationsMode}
            onChange={(e) => {
              setAnnotationsMode(e.target.value);
              if (errors.annotations) setErrors((prev) => ({ ...prev, annotations: undefined }));
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="">-- پیش‌فرض (ارسال نشود) --</option>
            <option value="true">true</option>
            <option value="false">false</option>
            <option value="custom">انتخاب موارد مشخص (nodes, distance, ...)</option>
          </select>

          {annotationsMode === 'custom' && (
            <div className="flex flex-wrap gap-2 pt-1" dir="ltr">
              {MATCH_ANNOTATION_PARTS.map((part) => {
                const checked = annotationParts.includes(part);
                return (
                  <label
                    key={part}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs font-mono cursor-pointer ${
                      checked
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleAnnotationPart(part)}
                      className="sr-only"
                    />
                    {part}
                  </label>
                );
              })}
            </div>
          )}
          {errors.annotations && <p className="text-xs text-red-600">{errors.annotations}</p>}
        </div>

        {/* Timestamps, Radiuses, Waypoints */}
        <div className="space-y-2">
          <div>
            <label htmlFor="match-timestamps" className="text-xs font-medium text-slate-600 block mb-1">
              timestamps (زمان Unix به ثانیه، جداشده با <span className="font-mono" dir="ltr">;</span> هم‌تعداد نقاط)
            </label>
            <input
              id="match-timestamps"
              type="text"
              dir="ltr"
              value={timestamps}
              onChange={(e) => {
                setTimestamps(e.target.value);
                if (errors.timestamps) setErrors((prev) => ({ ...prev, timestamps: undefined }));
              }}
              placeholder="1700000000;1700000010"
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.timestamps ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.timestamps && <p className="text-xs text-red-600 mt-1">{errors.timestamps}</p>}
          </div>

          <div>
            <label htmlFor="match-radiuses" className="text-xs font-medium text-slate-600 block mb-1">
              radiuses (شعاع به متر &ge; 0، جداشده با <span className="font-mono" dir="ltr">;</span> هم‌تعداد نقاط)
            </label>
            <input
              id="match-radiuses"
              type="text"
              dir="ltr"
              value={radiuses}
              onChange={(e) => {
                setRadiuses(e.target.value);
                if (errors.radiuses) setErrors((prev) => ({ ...prev, radiuses: undefined }));
              }}
              placeholder="5;10"
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.radiuses ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.radiuses && <p className="text-xs text-red-600 mt-1">{errors.radiuses}</p>}
          </div>

          <div>
            <label htmlFor="match-waypoints" className="text-xs font-medium text-slate-600 block mb-1">
              waypoints (اندیس نقاط، جداشده با <span className="font-mono" dir="ltr">;</span>)
            </label>
            <input
              id="match-waypoints"
              type="text"
              dir="ltr"
              value={waypoints}
              onChange={(e) => {
                setWaypoints(e.target.value);
                if (errors.waypoints) setErrors((prev) => ({ ...prev, waypoints: undefined }));
              }}
              placeholder="0;1"
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.waypoints ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.waypoints && <p className="text-xs text-red-600 mt-1">{errors.waypoints}</p>}
          </div>
        </div>
      </div>

      {/* Live Endpoint Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش URL نهایی:
        </span>
        <div
          className="text-xs font-mono text-slate-800 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          dir="ltr"
        >
          {endpointPreview}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button type="submit" loading={loading} disabled={loading || !hasToken}>
          ارسال درخواست Match
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
