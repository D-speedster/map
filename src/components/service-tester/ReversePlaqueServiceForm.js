'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { validateAndBuildReversePlaqueRequest } from '@/lib/reverse-validation';

export default function ReversePlaqueServiceForm({ loading, hasToken, onSubmit }) {
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [errors, setErrors] = useState({});

  const endpointPreview = useMemo(() => {
    const trimmedLat = lat.trim();
    const trimmedLon = lon.trim();
    if (!trimmedLat && !trimmedLon) {
      return '/reverse/no/?lat={lat}&lon={lon}';
    }
    return `/reverse/no/?lat=${trimmedLat || '{lat}'}&lon=${trimmedLon || '{lon}'}`;
  }, [lat, lon]);

  const handleReset = () => {
    setLat('');
    setLon('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = { lat, lon };
    const validation = validateAndBuildReversePlaqueRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="rounded-xl border border-[#1e3a5f]/20 bg-[#1e3a5f]/[0.03] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1e3a5f]">
          Reverse Geocoding with Plaque (آدرسیابی پلاکدار)
        </span>
        <span className="text-[11px] font-mono text-gray-600" dir="ltr">
          /reverse/no/
        </span>
      </div>

      {/* Latitude & Longitude Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reverse-plaque-lat" className="text-sm font-medium text-gray-700">
            عرض جغرافیایی (<span className="font-mono text-xs" dir="ltr">Latitude</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="reverse-plaque-lat"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lat}
            onChange={(e) => {
              setLat(e.target.value);
              if (errors.lat) setErrors((prev) => ({ ...prev, lat: undefined }));
            }}
            placeholder="35.6892"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
              errors.lat ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
          {errors.lat && <p className="text-xs text-red-600">{errors.lat}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reverse-plaque-lon" className="text-sm font-medium text-gray-700">
            طول جغرافیایی (<span className="font-mono text-xs" dir="ltr">Longitude</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="reverse-plaque-lon"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lon}
            onChange={(e) => {
              setLon(e.target.value);
              if (errors.lon) setErrors((prev) => ({ ...prev, lon: undefined }));
            }}
            placeholder="51.3890"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
              errors.lon ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
          {errors.lon && <p className="text-xs text-red-600">{errors.lon}</p>}
        </div>
      </div>

      {/* Resolved Endpoint Preview */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1">
        <span className="text-[11px] font-medium text-gray-500 block">
          پیش‌نمایش URL نهایی:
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
