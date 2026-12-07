'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  GEOFENCE_MODES,
  getGeofenceModeConfig,
  validateAndBuildGeofenceBoundariesRequest,
  validateGeoJsonForGeofence,
} from '@/lib/geofence-validation';

function formatFileSize(bytes) {
  if (bytes === null || bytes === undefined) return '';
  if (bytes < 1024) return `${bytes} بایت`;
  return `${(bytes / 1024).toFixed(2)} کیلوبایت (${bytes} بایت)`;
}

export default function GeofenceServiceForm({
  loading,
  hasToken,
  onModeChange,
  onUploadSubmit,
  onBoundariesSubmit,
}) {
  const [modeId, setModeId] = useState('stages');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [errors, setErrors] = useState({});

  const isStages = modeId === 'stages';

  const boundariesPreview = useMemo(() => {
    const trimmedLat = lat.trim() || '{lat}';
    const trimmedLon = lon.trim() || '{lon}';
    return `/geofence/boundaries/?lat=${trimmedLat}&lon=${trimmedLon}`;
  }, [lat, lon]);

  const handleSelectMode = (nextModeId) => {
    setModeId(nextModeId);
    setErrors({});
    setFileError('');
    onModeChange?.(getGeofenceModeConfig(nextModeId));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setFileError('');

    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const geoCheck = validateGeoJsonForGeofence(parsed);
      if (!geoCheck.isValid) {
        setFileError(geoCheck.error);
      }
    } catch {
      setFileError('فایل انتخاب‌شده JSON معتبر نیست.');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setFileError('');
    setLat('');
    setLon('');
    setErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isStages) {
      if (!selectedFile) {
        setFileError('لطفاً یک فایل GeoJSON برای فیلد polygons انتخاب کنید.');
        return;
      }

      try {
        const text = await selectedFile.text();
        const parsed = JSON.parse(text);
        const geoCheck = validateGeoJsonForGeofence(parsed);
        if (!geoCheck.isValid) {
          setFileError(geoCheck.error);
          return;
        }
      } catch {
        setFileError('فایل انتخاب‌شده JSON معتبر نیست.');
        return;
      }

      setFileError('');
      onUploadSubmit(selectedFile);
      return;
    }

    const rawParams = { lat, lon };
    const validation = validateAndBuildGeofenceBoundariesRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onBoundariesSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Mode Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700 block">
          انتخاب عملیات Geofence
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {GEOFENCE_MODES.map((mode) => {
            const active = modeId === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMode(mode.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-[#1e3a5f]/50'
                }`}
              >
                <div className="font-semibold">{mode.label}</div>
                <div
                  className={`text-[11px] mt-0.5 font-mono ${
                    active ? 'text-white/80' : 'text-gray-500'
                  }`}
                  dir="ltr"
                >
                  {mode.method} {mode.endpoint}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {isStages ? (
        <div className="space-y-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="geofence-file" className="text-sm font-medium text-gray-700">
              فایل GeoJSON نواحی (فیلد{' '}
              <span className="font-mono text-xs" dir="ltr">
                polygons
              </span>
              )
              <span className="text-red-500 mr-1">*</span>
            </label>
            <input
              id="geofence-file"
              type="file"
              accept=".geojson,.json,application/geo+json,application/json"
              onChange={handleFileChange}
              className="block w-full text-xs text-gray-700 file:ml-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#1e3a5f]/10 file:text-[#1e3a5f] hover:file:bg-[#1e3a5f]/20 border border-gray-300 rounded-lg p-1.5 bg-white"
            />
            {fileError && <p className="text-xs text-red-600">{fileError}</p>}
            <p className="text-[11px] text-gray-500">
              ساختارهای پشتیبانی‌شده: Polygon، MultiPolygon، Feature و FeatureCollection. فایل به‌صورت{' '}
              <span className="font-mono" dir="ltr">
                multipart/form-data
              </span>{' '}
              ارسال می‌شود.
            </p>
          </div>

          {selectedFile && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-gray-500">نام فایل: </span>
                <span className="font-mono font-semibold text-gray-800" dir="ltr">
                  {selectedFile.name}
                </span>
              </div>
              <div>
                <span className="text-gray-500">حجم: </span>
                <span className="font-semibold text-gray-800">
                  {formatFileSize(selectedFile.size)}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="geofence-lat" className="text-sm font-medium text-gray-700">
                عرض جغرافیایی (<span className="font-mono text-xs" dir="ltr">lat</span>)
                <span className="text-red-500 mr-1">*</span>
              </label>
              <input
                id="geofence-lat"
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
              <label htmlFor="geofence-lon" className="text-sm font-medium text-gray-700">
                طول جغرافیایی (<span className="font-mono text-xs" dir="ltr">lon</span>)
                <span className="text-red-500 mr-1">*</span>
              </label>
              <input
                id="geofence-lon"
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

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-1">
            <span className="text-[11px] font-medium text-gray-500 block">
              پیش‌نمایش URL نهایی:
            </span>
            <div
              className="text-xs font-mono text-gray-800 break-all bg-white border border-gray-200 rounded-lg px-2.5 py-1.5"
              dir="ltr"
            >
              {boundariesPreview}
            </div>
          </div>
        </div>
      )}

      {/* Documentation Scope Notice */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-[11px] text-gray-600 leading-relaxed">
        عملیات‌های مشاهده، ویرایش و حذف نواحی به دلیل نبود Endpoint و Method رسمی در مستندات فعلی پیاده‌سازی نشده‌اند.
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button type="submit" loading={loading} disabled={loading || !hasToken}>
          {isStages ? 'بارگذاری فایل نواحی' : 'بررسی نقطه'}
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
