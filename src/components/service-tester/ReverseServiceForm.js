'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  getReverseModeConfig,
  REVERSE_MODES,
  validateAndBuildReverseRequest,
} from '@/lib/reverse-validation';

export default function ReverseServiceForm({ loading, hasToken, onModeChange, onSubmit }) {
  const [modeId, setModeId] = useState('full');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [errors, setErrors] = useState({});

  const currentMode = getReverseModeConfig(modeId);

  const endpointPreview = useMemo(() => {
    const baseEndpoint = currentMode?.endpoint || '/reverse/';
    const trimmedLat = lat.trim();
    const trimmedLon = lon.trim();
    if (!trimmedLat && !trimmedLon) {
      return `${baseEndpoint}?lat={lat}&lon={lon}`;
    }
    return `${baseEndpoint}?lat=${trimmedLat || '{lat}'}&lon=${trimmedLon || '{lon}'}`;
  }, [currentMode, lat, lon]);

  const handleSelectMode = (nextModeId) => {
    setModeId(nextModeId);
    setErrors((prev) => ({ ...prev, modeId: undefined }));
    onModeChange?.(getReverseModeConfig(nextModeId));
  };

  const handleReset = () => {
    setLat('');
    setLon('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = { modeId, lat, lon };
    const validation = validateAndBuildReverseRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Mode Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700 block">
          انتخاب حالت سرویس Reverse Geocoding
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {REVERSE_MODES.map((mode) => {
            const active = modeId === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMode(mode.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                }`}
              >
                <div className="font-semibold">{mode.label}</div>
                <div
                  className={`text-xs mt-0.5 font-mono ${
                    active ? 'text-white/80' : 'text-slate-500'
                  }`}
                  dir="ltr"
                >
                  {mode.endpoint}
                </div>
              </button>
            );
          })}
        </div>
        {errors.modeId && <p className="text-xs text-red-600">{errors.modeId}</p>}
      </div>

      {/* Latitude & Longitude Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reverse-lat" className="text-sm font-medium text-slate-700">
            عرض جغرافیایی (<span className="font-mono text-xs" dir="ltr">Latitude</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="reverse-lat"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lat}
            onChange={(e) => {
              setLat(e.target.value);
              if (errors.lat) setErrors((prev) => ({ ...prev, lat: undefined }));
            }}
            placeholder="35.6892"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lat ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lat && <p className="text-xs text-red-600">{errors.lat}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reverse-lon" className="text-sm font-medium text-slate-700">
            طول جغرافیایی (<span className="font-mono text-xs" dir="ltr">Longitude</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="reverse-lon"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lon}
            onChange={(e) => {
              setLon(e.target.value);
              if (errors.lon) setErrors((prev) => ({ ...prev, lon: undefined }));
            }}
            placeholder="51.3890"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lon ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lon && <p className="text-xs text-red-600">{errors.lon}</p>}
        </div>
      </div>

      {/* Resolved Endpoint Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش مسیر نهایی (Endpoint):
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
