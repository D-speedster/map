'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  STATIC_MAP_COLORS,
  validateAndBuildStaticMapRequest,
} from '@/lib/static-map-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_MARKERS = () => [{ color: 'red', label: 'a', lon: '', lat: '' }];
const INITIAL_CENTER = () => ({ lon: '', lat: '' });

export default function StaticMapServiceForm({
  loading,
  hasToken,
  onInputsChange,
  onSubmit,
}) {
  const [width, setWidth] = useState('700');
  const [height, setHeight] = useState('500');
  const [zoomLevel, setZoomLevel] = useState('17');
  const [markers, setMarkers] = useState(INITIAL_MARKERS);
  const [center, setCenter] = useState(INITIAL_CENTER);
  const [errors, setErrors] = useState({});

  const showCenter = markers.length > 1;

  const queryPreview = useMemo(() => {
    const w = width.trim() || '{width}';
    const h = height.trim() || '{height}';
    const z = zoomLevel.trim() || '{zoom_level}';
    const markerParts = markers.map((m) => {
      const c = m.color || 'red';
      const l = m.label.trim() || '{label}';
      const lon = m.lon.trim() || '{lon}';
      const lat = m.lat.trim() || '{lat}';
      return `markers=color:${c}|label:${l}|${lon},${lat}`;
    });
    const parts = [`width=${w}`, `height=${h}`, ...markerParts];
    if (showCenter) {
      parts.push(`center=${center.lon.trim() || '{lon}'},${center.lat.trim() || '{lat}'}`);
    }
    parts.push(`zoom_level=${z}`);
    return `/static?${parts.join('&')}`;
  }, [width, height, zoomLevel, markers, showCenter, center]);

  const notifyChange = () => {
    onInputsChange?.();
  };

  const handleMarkerChange = (index, field, value) => {
    setMarkers((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: value } : m))
    );
    const key = `marker_${index}_${field}`;
    if (errors[key] || errors.markers) {
      setErrors((prev) => ({ ...prev, [key]: undefined, markers: undefined }));
    }
    notifyChange();
  };

  const handleAddMarker = () => {
    const nextChar = String.fromCharCode(97 + (markers.length % 26));
    setMarkers((prev) => [
      ...prev,
      { color: 'blue', label: nextChar, lon: '', lat: '' },
    ]);
    setErrors((prev) => ({ ...prev, markers: undefined }));
    notifyChange();
  };

  const handleRemoveMarker = (index) => {
    if (markers.length <= 1) return;
    setMarkers((prev) => prev.filter((_, idx) => idx !== index));
    setErrors({});
    notifyChange();
  };

  const handleReset = () => {
    setWidth('700');
    setHeight('500');
    setZoomLevel('17');
    setMarkers(INITIAL_MARKERS());
    setCenter(INITIAL_CENTER());
    setErrors({});
    notifyChange();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      width,
      height,
      zoom_level: zoomLevel,
      markers,
      ...(showCenter ? { center } : {}),
    };

    const validation = validateAndBuildStaticMapRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Dimensions & Zoom */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="static-width" className="text-xs font-medium text-slate-700">
            عرض تصویر (<span className="font-mono" dir="ltr">width</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="static-width"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={width}
            onChange={(e) => {
              setWidth(e.target.value);
              if (errors.width) setErrors((prev) => ({ ...prev, width: undefined }));
              notifyChange();
            }}
            placeholder="700"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.width ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.width && <p className="text-xs text-red-600">{errors.width}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="static-height" className="text-xs font-medium text-slate-700">
            ارتفاع تصویر (<span className="font-mono" dir="ltr">height</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="static-height"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={height}
            onChange={(e) => {
              setHeight(e.target.value);
              if (errors.height) setErrors((prev) => ({ ...prev, height: undefined }));
              notifyChange();
            }}
            placeholder="500"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.height ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.height && <p className="text-xs text-red-600">{errors.height}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="static-zoom" className="text-xs font-medium text-slate-700">
            بزرگ‌نمایی (<span className="font-mono" dir="ltr">zoom_level</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <select
            id="static-zoom"
            dir="ltr"
            value={zoomLevel}
            onChange={(e) => {
              setZoomLevel(e.target.value);
              if (errors.zoom_level) setErrors((prev) => ({ ...prev, zoom_level: undefined }));
              notifyChange();
            }}
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.zoom_level ? 'border-red-400 bg-red-50' : 'border-slate-300'
            }`}
          >
            {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          {errors.zoom_level && <p className="text-xs text-red-600">{errors.zoom_level}</p>}
        </div>
      </div>

      {/* Markers */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">
            نشانگرهای نقشه (<span className="font-mono text-xs" dir="ltr">markers</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <span className="text-xs text-slate-500">ترتیب مختصات: Longitude, Latitude</span>
        </div>

        {errors.markers && <p className="text-xs text-red-600">{errors.markers}</p>}

        <div className="space-y-2.5">
          {markers.map((marker, index) => {
            const colorErr = errors[`marker_${index}_color`];
            const labelErr = errors[`marker_${index}_label`];
            const lonErr = errors[`marker_${index}_lon`];
            const latErr = errors[`marker_${index}_lat`];

            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">نشانگر {toPersianDigits(index + 1)}</span>
                  {markers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMarker(index)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      حذف نشانگر
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label htmlFor={`marker-color-${index}`} className="text-xs text-slate-700">
                      رنگ (<span className="font-mono" dir="ltr">color</span>)
                    </label>
                    <select
                      id={`marker-color-${index}`}
                      dir="ltr"
                      value={marker.color}
                      onChange={(e) => handleMarkerChange(index, 'color', e.target.value)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        colorErr ? 'border-red-400 bg-red-50' : 'border-slate-300'
                      }`}
                    >
                      {STATIC_MAP_COLORS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {colorErr && <p className="text-xs text-red-600">{colorErr}</p>}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor={`marker-label-${index}`} className="text-xs text-slate-700">
                      برچسب (<span className="font-mono" dir="ltr">label</span>)
                    </label>
                    <input
                      id={`marker-label-${index}`}
                      type="text"
                      dir="ltr"
                      value={marker.label}
                      onChange={(e) => handleMarkerChange(index, 'label', e.target.value)}
                      placeholder="a"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        labelErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {labelErr && <p className="text-xs text-red-600">{labelErr}</p>}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor={`marker-lon-${index}`} className="text-xs text-slate-700">
                      طول جغرافیایی (<span className="font-mono" dir="ltr">Longitude</span>)
                    </label>
                    <input
                      id={`marker-lon-${index}`}
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={marker.lon}
                      onChange={(e) => handleMarkerChange(index, 'lon', e.target.value)}
                      placeholder="51.394912"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                        lonErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                      }`}
                    />
                    {lonErr && <p className="text-xs text-red-600">{lonErr}</p>}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor={`marker-lat-${index}`} className="text-xs text-slate-700">
                      عرض جغرافیایی (<span className="font-mono" dir="ltr">Latitude</span>)
                    </label>
                    <input
                      id={`marker-lat-${index}`}
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={marker.lat}
                      onChange={(e) => handleMarkerChange(index, 'lat', e.target.value)}
                      placeholder="35.72164"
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
          onClick={handleAddMarker}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-brand-600/40 text-xs font-medium text-brand-700 hover:bg-brand-600/5 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          افزودن نشانگر جدید
        </button>
      </div>

      {/* Center (Only when > 1 Marker) */}
      {showCenter && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900">
              مرکز نقشه (<span className="font-mono" dir="ltr">center</span>)
              <span className="text-red-500 mr-1">*</span>
            </span>
            <span className="text-xs text-amber-800">در حالت چند نشانگر اجباری است</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="center-lon" className="text-xs text-slate-700">
                طول جغرافیایی مرکز (<span className="font-mono" dir="ltr">Longitude</span>)
              </label>
              <input
                id="center-lon"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={center.lon}
                onChange={(e) => {
                  setCenter((prev) => ({ ...prev, lon: e.target.value }));
                  if (errors.center_lon) setErrors((prev) => ({ ...prev, center_lon: undefined }));
                  notifyChange();
                }}
                placeholder="51.394912"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                  errors.center_lon ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.center_lon && <p className="text-xs text-red-600">{errors.center_lon}</p>}
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="center-lat" className="text-xs text-slate-700">
                عرض جغرافیایی مرکز (<span className="font-mono" dir="ltr">Latitude</span>)
              </label>
              <input
                id="center-lat"
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={center.lat}
                onChange={(e) => {
                  setCenter((prev) => ({ ...prev, lat: e.target.value }));
                  if (errors.center_lat) setErrors((prev) => ({ ...prev, center_lat: undefined }));
                  notifyChange();
                }}
                placeholder="35.72164"
                className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                  errors.center_lat ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.center_lat && <p className="text-xs text-red-600">{errors.center_lat}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Request Preview (Never includes API Key) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش URL و Query نهایی:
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
          دریافت کروکی نقشه
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
