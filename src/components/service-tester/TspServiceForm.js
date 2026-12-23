'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  TSP_ANNOTATION_OPTIONS,
  TSP_DESTINATION_OPTIONS,
  TSP_GEOMETRY_OPTIONS,
  TSP_OVERVIEW_OPTIONS,
  TSP_SOURCE_OPTIONS,
  validateAndBuildTspRequest,
} from '@/lib/tsp-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_POINTS = () => [
  { lon: '', lat: '' },
  { lon: '', lat: '' },
];

export default function TspServiceForm({ loading, hasToken, onSubmit }) {
  const [points, setPoints] = useState(INITIAL_POINTS);
  const [roundtrip, setRoundtrip] = useState(true);
  const [source, setSource] = useState('any');
  const [destination, setDestination] = useState('any');
  const [steps, setSteps] = useState(false);
  const [annotations, setAnnotations] = useState('false');
  const [geometries, setGeometries] = useState('polyline');
  const [overview, setOverview] = useState('simplified');
  const [errors, setErrors] = useState({});

  const combinationInvalid =
    roundtrip === false && !(source === 'first' && destination === 'last');

  const queryPreview = useMemo(() => {
    const coords = points
      .map((p) => `${p.lon.trim() || '{lon}'},${p.lat.trim() || '{lat}'}`)
      .join(';');
    const query = `roundtrip=${roundtrip}&source=${source}&destination=${destination}&steps=${steps}&annotations=${annotations}&geometries=${geometries}&overview=${overview}`;
    return `/vrp/tsp/v1/driving/${coords}?${query}`;
  }, [points, roundtrip, source, destination, steps, annotations, geometries, overview]);

  const handlePointChange = (index, field, value) => {
    setPoints((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, [field]: value } : p))
    );
    const key = `point_${index}_${field}`;
    if (errors[key] || errors.points) {
      setErrors((prev) => ({ ...prev, [key]: undefined, points: undefined }));
    }
  };

  const handleAddPoint = () => {
    setPoints((prev) => [...prev, { lon: '', lat: '' }]);
    if (errors.points) setErrors((prev) => ({ ...prev, points: undefined }));
  };

  const handleRemovePoint = (index) => {
    if (points.length <= 2) return;
    setPoints((prev) => prev.filter((_, idx) => idx !== index));
    setErrors({});
  };

  const handleReset = () => {
    setPoints(INITIAL_POINTS());
    setRoundtrip(true);
    setSource('any');
    setDestination('any');
    setSteps(false);
    setAnnotations('false');
    setGeometries('polyline');
    setOverview('simplified');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      points,
      roundtrip,
      source,
      destination,
      steps,
      annotations,
      geometries,
      overview,
    };

    const validation = validateAndBuildTspRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Coordinate Order Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
        <strong>نکته مهم:</strong> ترتیب مختصات در Path سرویس TSP به‌صورت{' '}
        <span className="font-mono font-semibold" dir="ltr">
          Longitude,Latitude
        </span>{' '}
        است.
      </div>

      {/* Points List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">
            نقاط مسیر (<span className="font-mono text-xs" dir="ltr">coordinates</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <span className="text-xs text-slate-500">{toPersianDigits(points.length)} نقطه</span>
        </div>

        {errors.points && <p className="text-xs text-red-600">{errors.points}</p>}

        <div className="space-y-2.5">
          {points.map((point, index) => {
            const lonErr = errors[`point_${index}_lon`];
            const latErr = errors[`point_${index}_lat`];

            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">نقطه {toPersianDigits(index + 1)}</span>
                  {points.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePoint(index)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      حذف نقطه
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`tsp-lon-${index}`} className="text-xs text-slate-700">
                      طول جغرافیایی (<span className="font-mono" dir="ltr">Longitude</span>)
                    </label>
                    <input
                      id={`tsp-lon-${index}`}
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={point.lon}
                      onChange={(e) => handlePointChange(index, 'lon', e.target.value)}
                      placeholder="51.3890"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        lonErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {lonErr && <p className="text-xs text-red-600">{lonErr}</p>}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor={`tsp-lat-${index}`} className="text-xs text-slate-700">
                      عرض جغرافیایی (<span className="font-mono" dir="ltr">Latitude</span>)
                    </label>
                    <input
                      id={`tsp-lat-${index}`}
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={point.lat}
                      onChange={(e) => handlePointChange(index, 'lat', e.target.value)}
                      placeholder="35.6892"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        latErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {latErr && <p className="text-xs text-red-600">{latErr}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleAddPoint}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-brand-600/40 text-xs font-medium text-brand-700 hover:bg-brand-600/5 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          افزودن نقطه جدید
        </button>
      </div>

      {/* Roundtrip, Source, Destination */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-roundtrip" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">roundtrip</span>
          </label>
          <select
            id="tsp-roundtrip"
            dir="ltr"
            value={String(roundtrip)}
            onChange={(e) => {
              setRoundtrip(e.target.value === 'true');
              setErrors((prev) => ({ ...prev, roundtrip: undefined, combination: undefined }));
            }}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-source" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">source</span>
          </label>
          <select
            id="tsp-source"
            dir="ltr"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setErrors((prev) => ({ ...prev, source: undefined, combination: undefined }));
            }}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            {TSP_SOURCE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-destination" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">destination</span>
          </label>
          <select
            id="tsp-destination"
            dir="ltr"
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value);
              setErrors((prev) => ({ ...prev, destination: undefined, combination: undefined }));
            }}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            {TSP_DESTINATION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(combinationInvalid || errors.combination) && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {errors.combination ||
            'وقتی roundtrip برابر false است، فقط ترکیب source=first و destination=last مجاز می‌باشد.'}
        </div>
      )}

      {/* Steps, Annotations, Geometries, Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-steps" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">steps</span>
          </label>
          <select
            id="tsp-steps"
            dir="ltr"
            value={String(steps)}
            onChange={(e) => setSteps(e.target.value === 'true')}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="false">false</option>
            <option value="true">true</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-annotations" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">annotations</span>
          </label>
          <select
            id="tsp-annotations"
            dir="ltr"
            value={annotations}
            onChange={(e) => setAnnotations(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            {TSP_ANNOTATION_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-geometries" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">geometries</span>
          </label>
          <select
            id="tsp-geometries"
            dir="ltr"
            value={geometries}
            onChange={(e) => setGeometries(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            {TSP_GEOMETRY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="tsp-overview" className="text-xs font-medium text-slate-700">
            <span className="font-mono" dir="ltr">overview</span>
          </label>
          <select
            id="tsp-overview"
            dir="ltr"
            value={overview}
            onChange={(e) => setOverview(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            {TSP_OVERVIEW_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Final Path & Query Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش Path و Query نهایی:
        </span>
        <div
          className="text-xs font-mono text-slate-800 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          dir="ltr"
        >
          {queryPreview}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button type="submit" loading={loading} disabled={loading || !hasToken}>
          ارسال درخواست
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
