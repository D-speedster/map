'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { ETA_INPUT_MODES, validateAndBuildEtaRequest } from '@/lib/eta-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_POINTS = () => [
  { lon: '', lat: '' },
  { lon: '', lat: '' },
];

export default function EtaServiceForm({ loading, hasToken, onSubmit }) {
  const [mode, setMode] = useState(ETA_INPUT_MODES.COORDINATES);
  const [points, setPoints] = useState(INITIAL_POINTS);
  const [polyline, setPolyline] = useState('');
  const [errors, setErrors] = useState({});

  const endpointPreview = useMemo(() => {
    if (mode === ETA_INPUT_MODES.COORDINATES) {
      const hasAnyValue = points.some((p) => p.lon.trim() || p.lat.trim());
      if (!hasAnyValue) return '/eta/driving/{lon1},{lat1};{lon2},{lat2}';
      const joined = points
        .map((p) => `${p.lon.trim() || '{lon}'},${p.lat.trim() || '{lat}'}`)
        .join(';');
      return `/eta/driving/${joined}`;
    }

    const trimmed = polyline.trim();
    if (!trimmed) return '/eta/driving/polyline(...)';
    const match = trimmed.match(/^polyline\((.*)\)$/s);
    const formatted = match ? `polyline(${match[1].trim()})` : `polyline(${trimmed})`;
    return `/eta/driving/${formatted}`;
  }, [mode, points, polyline]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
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
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams =
      mode === ETA_INPUT_MODES.COORDINATES
        ? { mode, points }
        : { mode, polyline };

    const validation = validateAndBuildEtaRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  const getPointRoleLabel = (index) => {
    if (index === 0) return 'مبدا';
    if (index === points.length - 1) return 'مقصد';
    return 'نقطه میانی';
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Mode Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 block">
          حالت ورودی مسیر
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleModeChange(ETA_INPUT_MODES.COORDINATES)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
              mode === ETA_INPUT_MODES.COORDINATES
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
            }`}
          >
            <div className="font-semibold">حالت A: ورود مختصات</div>
            <div
              className={`text-xs mt-0.5 font-mono ${
                mode === ETA_INPUT_MODES.COORDINATES ? 'text-white/80' : 'text-slate-500'
              }`}
              dir="ltr"
            >
              lon,lat;lon,lat
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange(ETA_INPUT_MODES.POLYLINE)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
              mode === ETA_INPUT_MODES.POLYLINE
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
            }`}
          >
            <div className="font-semibold">حالت B: ورود Polyline</div>
            <div
              className={`text-xs mt-0.5 font-mono ${
                mode === ETA_INPUT_MODES.POLYLINE ? 'text-white/80' : 'text-slate-500'
              }`}
              dir="ltr"
            >
              polyline(...)
            </div>
          </button>
        </div>
      </div>

      {mode === ETA_INPUT_MODES.COORDINATES ? (
        <div className="space-y-3">
          {/* Important Coordinate Order Notice */}
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
            <strong>نکته مهم:</strong> ترتیب مختصات در این سرویس{' '}
            <span className="font-mono font-semibold" dir="ltr">
              Longitude,Latitude
            </span>{' '}
            است (ابتدا طول جغرافیایی و سپس عرض جغرافیایی). نقاط با همین ترتیب به API ارسال می‌شوند.
          </div>

          {errors.points && (
            <p className="text-xs text-red-600">{errors.points}</p>
          )}

          {/* Points List */}
          <div className="space-y-2.5">
            {points.map((point, index) => {
              const lonError = errors[`point_${index}_lon`];
              const latError = errors[`point_${index}_lat`];

              return (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      نقطه {toPersianDigits(index + 1)}{' '}
                      <span className="font-normal text-slate-500">
                        ({getPointRoleLabel(index)})
                      </span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMovePoint(index, -1)}
                        disabled={index === 0}
                        title="انتقال به بالا"
                        aria-label={`انتقال نقطه ${toPersianDigits(index + 1)} به بالا`}
                        className="p-1 rounded-md text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMovePoint(index, 1)}
                        disabled={index === points.length - 1}
                        title="انتقال به پایین"
                        aria-label={`انتقال نقطه ${toPersianDigits(index + 1)} به پایین`}
                        className="p-1 rounded-md text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      {points.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePoint(index)}
                          title="حذف نقطه"
                          aria-label={`حذف نقطه ${toPersianDigits(index + 1)}`}
                          className="p-1 rounded-md text-red-500 hover:bg-red-50 transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`eta-lon-${index}`}
                        className="text-xs font-medium text-slate-700"
                      >
                        طول جغرافیایی (<span className="font-mono" dir="ltr">Longitude</span>)
                        <span className="text-red-500 mr-1">*</span>
                      </label>
                      <input
                        id={`eta-lon-${index}`}
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={point.lon}
                        onChange={(e) => handlePointChange(index, 'lon', e.target.value)}
                        placeholder="51.3890"
                        className={`w-full px-3 py-1.5 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                          lonError ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                        }`}
                      />
                      {lonError && <p className="text-xs text-red-600">{lonError}</p>}
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`eta-lat-${index}`}
                        className="text-xs font-medium text-slate-700"
                      >
                        عرض جغرافیایی (<span className="font-mono" dir="ltr">Latitude</span>)
                        <span className="text-red-500 mr-1">*</span>
                      </label>
                      <input
                        id={`eta-lat-${index}`}
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={point.lat}
                        onChange={(e) => handlePointChange(index, 'lat', e.target.value)}
                        placeholder="35.6892"
                        className={`w-full px-3 py-1.5 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                          latError ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                        }`}
                      />
                      {latError && <p className="text-xs text-red-600">{latError}</p>}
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
      ) : (
        <div className="space-y-2">
          <label htmlFor="eta-polyline" className="text-sm font-medium text-slate-700 block">
            رشته Polyline
            <span className="text-red-500 mr-1">*</span>
          </label>
          <textarea
            id="eta-polyline"
            rows={3}
            dir="ltr"
            value={polyline}
            onChange={(e) => {
              setPolyline(e.target.value);
              if (errors.polyline) {
                setErrors((prev) => ({ ...prev, polyline: undefined }));
              }
            }}
            placeholder="ofp_Ik_vpAilAyu@te@g`E"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 resize-y ${
              errors.polyline ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.polyline && <p className="text-xs text-red-600">{errors.polyline}</p>}
          <p className="text-xs text-slate-500 leading-relaxed">
            می‌توانید رشته خام یا عبارت کامل{' '}
            <span className="font-mono" dir="ltr">
              polyline(...)
            </span>{' '}
            را وارد کنید؛ در صورت نبود پیشوند، فرمت استاندارد به‌صورت خودکار اعمال می‌شود.
          </p>
        </div>
      )}

      {/* Resolved Endpoint Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش مسیر نهایی (Path):
        </span>
        <div
          className="text-xs font-mono text-slate-800 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          dir="ltr"
        >
          {endpointPreview}
        </div>
      </div>

      {/* Submit & Reset Actions */}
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
