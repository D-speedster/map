'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  getTourAreaModeConfig,
  TOUR_AREA_MODES,
  validateAndBuildTourAreaRequest,
} from '@/lib/tour-area-validation';

export default function TourAreaServiceForm({ loading, hasToken, onModeChange, onSubmit }) {
  const [modeId, setModeId] = useState('tour-geom');
  const [postalcode, setPostalcode] = useState('');
  const [errors, setErrors] = useState({});

  const currentMode = getTourAreaModeConfig(modeId);

  const endpointPreview = useMemo(() => {
    const template = currentMode?.template || '/geo-data/postalcodes/{postalcode}/tour-geom';
    const trimmed = postalcode.trim();
    return template.replace('{postalcode}', trimmed || '{postalcode}');
  }, [currentMode, postalcode]);

  const handleSelectMode = (nextModeId) => {
    setModeId(nextModeId);
    setErrors((prev) => ({ ...prev, modeId: undefined }));
    onModeChange?.(getTourAreaModeConfig(nextModeId));
  };

  const handleReset = () => {
    setPostalcode('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = { modeId, postalcode };
    const validation = validateAndBuildTourAreaRequest(rawParams);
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
        <label className="text-sm font-medium text-gray-700 block">
          انتخاب نوع درخواست Tour Area
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {TOUR_AREA_MODES.map((mode) => {
            const active = modeId === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMode(mode.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-[#1e3a5f]/50'
                }`}
              >
                <div className="font-semibold" dir="ltr">
                  {mode.label}
                </div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    active ? 'text-white/80' : 'text-gray-500'
                  }`}
                >
                  {mode.faLabel}
                </div>
              </button>
            );
          })}
        </div>
        {errors.modeId && <p className="text-xs text-red-600">{errors.modeId}</p>}
      </div>

      {/* Postal Code Input */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tour-area-postalcode" className="text-sm font-medium text-gray-700">
          کد پستی ۱۰ رقمی (<span className="font-mono text-xs" dir="ltr">postalcode</span>)
          <span className="text-red-500 mr-1">*</span>
        </label>
        <input
          id="tour-area-postalcode"
          type="text"
          inputMode="numeric"
          maxLength={10}
          dir="ltr"
          value={postalcode}
          onChange={(e) => {
            setPostalcode(e.target.value);
            if (errors.postalcode) {
              setErrors((prev) => ({ ...prev, postalcode: undefined }));
            }
          }}
          placeholder="1136913111"
          className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
            errors.postalcode ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
          }`}
        />
        {errors.postalcode && <p className="text-xs text-red-600">{errors.postalcode}</p>}
        <p className="text-[11px] text-gray-500">
          فقط ارقام انگلیسی ۰ تا ۹ پذیرفته می‌شوند و صفر ابتدایی کد پستی حفظ خواهد شد.
        </p>
      </div>

      {/* Resolved Endpoint Preview */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1">
        <span className="text-[11px] font-medium text-gray-500 block">
          پیش‌نمایش Endpoint نهایی:
        </span>
        <div
          className="text-xs font-mono text-gray-800 break-all bg-white border border-gray-200 rounded-lg px-2.5 py-1.5"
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
