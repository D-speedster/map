'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  getRouteModeConfig,
  ROUTE_GEOMETRIES_OPTIONS,
  ROUTE_INPUT_MODES,
  ROUTE_MODES,
  ROUTE_OVERVIEW_OPTIONS,
  validateAndBuildRouteRequest,
} from '@/lib/route-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_POINTS = () => [
  { lon: '', lat: '' },
  { lon: '', lat: '' },
];

export default function RouteServiceForm({ loading, hasToken, onModeChange, onSubmit }) {
  const [routeType, setRouteType] = useState('route');
  const [inputMode, setInputMode] = useState(ROUTE_INPUT_MODES.COORDINATES);
  const [points, setPoints] = useState(INITIAL_POINTS);
  const [polyline, setPolyline] = useState('');
  const [alternatives, setAlternatives] = useState('');
  const [steps, setSteps] = useState('');
  const [overview, setOverview] = useState('');
  const [geometries, setGeometries] = useState('');
  const [errors, setErrors] = useState({});

  const endpointPreview = useMemo(() => {
    const modeConfig = getRouteModeConfig(routeType) || ROUTE_MODES[0];
    let coordPart = '';

    if (inputMode === ROUTE_INPUT_MODES.COORDINATES) {
      const hasAnyValue = points.some((p) => p.lon.trim() || p.lat.trim());
      coordPart = hasAnyValue
        ? points
            .map((p) => `${p.lon.trim() || '{lon}'},${p.lat.trim() || '{lat}'}`)
            .join(';')
        : '{lon1},{lat1};{lon2},{lat2}';
    } else {
      const trimmed = polyline.trim();
      if (!trimmed) {
        coordPart = 'polyline(...)';
      } else {
        const match = trimmed.match(/^polyline\((.*)\)$/s);
        coordPart = match ? `polyline(${match[1].trim()})` : `polyline(${trimmed})`;
      }
    }

    const query = new URLSearchParams();
    if (alternatives) query.set('alternatives', alternatives);
    if (steps) query.set('steps', steps);
    if (overview) query.set('overview', overview);
    if (geometries) query.set('geometries', geometries);

    const qs = query.toString();
    return `${modeConfig.pathPrefix}/${coordPart}${qs ? `?${qs}` : ''}`;
  }, [routeType, inputMode, points, polyline, alternatives, steps, overview, geometries]);

  const handleSelectRouteType = (nextType) => {
    setRouteType(nextType);
    setErrors((prev) => ({ ...prev, routeType: undefined }));
    onModeChange?.(getRouteModeConfig(nextType));
  };

  const handleInputModeChange = (nextInputMode) => {
    setInputMode(nextInputMode);
    setErrors({});
  };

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

  const handleReset = () => {
    setPoints(INITIAL_POINTS());
    setPolyline('');
    setAlternatives('');
    setSteps('');
    setOverview('');
    setGeometries('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      routeType,
      inputMode,
      ...(inputMode === ROUTE_INPUT_MODES.COORDINATES ? { points } : { polyline }),
      ...(alternatives ? { alternatives } : {}),
      ...(steps ? { steps } : {}),
      ...(overview ? { overview } : {}),
      ...(geometries ? { geometries } : {}),
    };

    const validation = validateAndBuildRouteRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Route Type Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 block">
          نوع مسیریابی
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ROUTE_MODES.map((mode) => {
            const active = routeType === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectRouteType(mode.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                }`}
              >
                <div className="font-semibold">{mode.label}</div>
                <div
                  className={`text-xs mt-0.5 font-mono truncate ${
                    active ? 'text-white/80' : 'text-slate-500'
                  }`}
                  dir="ltr"
                >
                  {mode.pathPrefix}
                </div>
              </button>
            );
          })}
        </div>
        {errors.routeType && <p className="text-xs text-red-600">{errors.routeType}</p>}
      </div>

      {/* Input Mode Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 block">
          حالت ورودی مختصات
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleInputModeChange(ROUTE_INPUT_MODES.COORDINATES)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              inputMode === ROUTE_INPUT_MODES.COORDINATES
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
            }`}
          >
            نقاط مختصات (lon,lat)
          </button>
          <button
            type="button"
            onClick={() => handleInputModeChange(ROUTE_INPUT_MODES.POLYLINE)}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              inputMode === ROUTE_INPUT_MODES.POLYLINE
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
            }`}
          >
            Polyline
          </button>
        </div>
      </div>

      {/* Coordinates or Polyline Input */}
      {inputMode === ROUTE_INPUT_MODES.COORDINATES ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              نقاط مسیر (حداقل ۲ نقطه با ترتیب <span className="font-mono" dir="ltr">longitude,latitude</span>)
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
                      نقطه {toPersianDigits(index + 1)} {index === 0 ? '(مبدا)' : index === points.length - 1 ? '(مقصد)' : '(میانی)'}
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
                        placeholder="Longitude (e.g. 51.421047)"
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
                        placeholder="Latitude (e.g. 35.732936)"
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
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="route-polyline" className="text-sm font-medium text-slate-700 block">
            مقدار Polyline
            <span className="text-red-500 mr-1">*</span>
          </label>
          <textarea
            id="route-polyline"
            rows={3}
            dir="ltr"
            value={polyline}
            onChange={(e) => {
              setPolyline(e.target.value);
              if (errors.polyline) setErrors((prev) => ({ ...prev, polyline: undefined }));
            }}
            placeholder="polyline(ofp_Ik_vpAilAyu@te@g\E)"
            className={`w-full px-3 py-2 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.polyline ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.polyline && <p className="text-xs text-red-600">{errors.polyline}</p>}
        </div>
      )}

      {/* Optional Query Parameters */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
        <span className="text-xs font-semibold text-slate-700 block">
          پارامترهای اختیاری (Query Parameters)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="route-alternatives" className="text-xs font-medium text-slate-600 block mb-1">
              alternatives
            </label>
            <select
              id="route-alternatives"
              dir="ltr"
              value={alternatives}
              onChange={(e) => setAlternatives(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          </div>

          <div>
            <label htmlFor="route-steps" className="text-xs font-medium text-slate-600 block mb-1">
              steps
            </label>
            <select
              id="route-steps"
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
            <label htmlFor="route-overview" className="text-xs font-medium text-slate-600 block mb-1">
              overview
            </label>
            <select
              id="route-overview"
              dir="ltr"
              value={overview}
              onChange={(e) => setOverview(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              {ROUTE_OVERVIEW_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="route-geometries" className="text-xs font-medium text-slate-600 block mb-1">
              geometries
            </label>
            <select
              id="route-geometries"
              dir="ltr"
              value={geometries}
              onChange={(e) => setGeometries(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">-- پیش‌فرض (ارسال نشود) --</option>
              {ROUTE_GEOMETRIES_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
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
          محاسبه مسیر
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
