'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import {
  getTileMethodConfig,
  TILE_METHODS,
  tehranSample,
  tileLocation,
  validateAndBuildTileRequest,
  WMS_DEFAULTS,
} from '@/lib/tile-validation';

const RASTER_METHODS = TILE_METHODS.filter((m) => m.group === 'Raster');
const VECTOR_METHODS = TILE_METHODS.filter((m) => m.group === 'Vector');

export default function TileServiceForm({ loading, hasToken, onMethodChange, onSubmit }) {
  const [methodId, setMethodId] = useState('raster-tms');
  const [coords, setCoords] = useState({ z: '', x: '', y: '' });
  const [useSample, setUseSample] = useState(false);
  const { z, x, y } = useSample ? tehranSample(methodId) : coords;
  const changeCoord = (key, value) => {
    setCoords({ z, x, y, [key]: value });
    setUseSample(false);
  };
  const [wmsFields, setWmsFields] = useState({ ...WMS_DEFAULTS });
  const [errors, setErrors] = useState({});

  const location = tileLocation({ methodId, z, x, y });
  const currentMethod = getTileMethodConfig(methodId);
  const isWms = currentMethod?.type === 'wms';

  const parsedZ = /^\d+$/.test(String(z).trim()) ? Number(String(z).trim()) : null;
  const maxTileIndex =
    parsedZ !== null && parsedZ >= 0 && parsedZ <= 20 ? Math.pow(2, parsedZ) : null;

  const handleSelectMethod = (nextId) => {
    if (nextId === 'vector-mobile') setUseSample(false);
    setMethodId(nextId);
    setErrors({});
    onMethodChange?.(getTileMethodConfig(nextId));
  };

  const handleWmsChange = (field, value) => {
    setWmsFields((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleReset = () => {
    setCoords({ z: '', x: '', y: '' });
    setUseSample(false);
    setWmsFields({ ...WMS_DEFAULTS });
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = isWms
      ? { methodId, ...wmsFields }
      : { methodId, z, x, y };

    const validation = validateAndBuildTileRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Method Selector */}
      <div className="space-y-3">
        <label className="text-sm font-medium text-slate-700 block">
          انتخاب روش درخواست Tile
          <span className="text-red-500 mr-1">*</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Raster */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <span className="text-xs font-semibold text-slate-700 block">Raster</span>
            <div className="flex flex-wrap gap-1.5">
              {RASTER_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectMethod(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    methodId === m.id
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Vector */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <span className="text-xs font-semibold text-slate-700 block">Vector</span>
            <div className="flex flex-wrap gap-1.5">
              {VECTOR_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectMethod(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    methodId === m.id
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Parameters */}
      {isWms ? (
        <div className="space-y-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="wms-bbox" className="text-sm font-medium text-slate-700">
              محدوده (<span className="font-mono text-xs" dir="ltr">bbox</span>)
              <span className="text-red-500 mr-1">*</span>
            </label>
            <input
              id="wms-bbox"
              type="text"
              dir="ltr"
              value={wmsFields.bbox}
              onChange={(e) => handleWmsChange('bbox', e.target.value)}
              placeholder="مقدار bbox را مطابق قرارداد سرویس وارد کنید"
              className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.bbox ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.bbox && <p className="text-xs text-red-600">{errors.bbox}</p>}
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              مقدار <span className="font-mono" dir="ltr">bbox</span> بدون تبدیل خودکار ترتیب مختصات ارسال می‌شود. پیش از ارسال واقعی، ترتیب دقیق مختصات در مستندات WMS بررسی شود.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: 'srs', label: 'SRS' },
              { key: 'format', label: 'Format' },
              { key: 'layers', label: 'Layers' },
              { key: 'service', label: 'Service' },
              { key: 'version', label: 'Version' },
              { key: 'request', label: 'Request' },
              { key: 'width', label: 'Width', type: 'number' },
              { key: 'height', label: 'Height', type: 'number' },
            ].map((field) => (
              <div key={field.key} className="flex flex-col gap-1">
                <label htmlFor={`wms-${field.key}`} className="text-xs font-medium text-slate-700">
                  {field.label}
                </label>
                <input
                  id={`wms-${field.key}`}
                  type={field.type || 'text'}
                  dir="ltr"
                  value={wmsFields[field.key]}
                  onChange={(e) => handleWmsChange(field.key, e.target.value)}
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                    errors[field.key] ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                  }`}
                />
                {errors[field.key] && (
                  <p className="text-xs text-red-600">{errors[field.key]}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tile-z" className="text-sm font-medium text-slate-700">
                زوم (<span className="font-mono text-xs" dir="ltr">z</span>)
                <span className="text-red-500 mr-1">*</span>
              </label>
              <input
                id="tile-z"
                type="number"
                min={0}
                max={20}
                step={1}
                dir="ltr"
                value={z}
                onChange={(e) => {
                  changeCoord('z', e.target.value);
                  if (errors.z || errors.x || errors.y) {
                    setErrors((prev) => ({ ...prev, z: undefined, x: undefined, y: undefined }));
                  }
                }}
                placeholder="0 - 20"
                className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                  errors.z ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.z && <p className="text-xs text-red-600">{errors.z}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="tile-x" className="text-sm font-medium text-slate-700">
                مختصات <span className="font-mono text-xs" dir="ltr">x</span>
                <span className="text-red-500 mr-1">*</span>
              </label>
              <input
                id="tile-x"
                type="number"
                min={0}
                step={1}
                dir="ltr"
                value={x}
                onChange={(e) => {
                  changeCoord('x', e.target.value);
                  if (errors.x) setErrors((prev) => ({ ...prev, x: undefined }));
                }}
                placeholder={maxTileIndex ? `0 - ${maxTileIndex - 1}` : '0+'}
                className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                  errors.x ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.x && <p className="text-xs text-red-600">{errors.x}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="tile-y" className="text-sm font-medium text-slate-700">
                مختصات <span className="font-mono text-xs" dir="ltr">y</span>
                <span className="text-red-500 mr-1">*</span>
              </label>
              <input
                id="tile-y"
                type="number"
                min={0}
                step={1}
                dir="ltr"
                value={y}
                onChange={(e) => {
                  changeCoord('y', e.target.value);
                  if (errors.y) setErrors((prev) => ({ ...prev, y: undefined }));
                }}
                placeholder={maxTileIndex ? `0 - ${maxTileIndex - 1}` : '0+'}
                className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                  errors.y ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                }`}
              />
              {errors.y && <p className="text-xs text-red-600">{errors.y}</p>}
            </div>
          </div>

          {location && (
            <div className="text-xs leading-6 text-slate-600 rounded-lg bg-slate-50 p-2">
              مرکز تقریبی کاشی (عرض، طول) <bdi dir="ltr">{location.lat.toFixed(4)}, {location.lon.toFixed(4)}</bdi>
              {location.lat < 0 && <span className="block text-amber-700">این کاشی در نیمکرهٔ جنوبی است. اگر دنبال ایران هستید، مقدار Y را بررسی کنید.</span>}
              {location.y !== location.oppositeY && (
                <button type="button" className="block text-brand-700 hover:underline" disabled={loading}
                  onClick={() => changeCoord('y', String(location.oppositeY))}>
                  تبدیل Y از {methodId.endsWith('-tms') ? 'XYZ به TMS' : 'TMS به XYZ'} ({location.oppositeY})
                </button>
              )}
            </div>
          )}
          {methodId !== 'vector-mobile' && (
            <button type="button" className="text-xs text-brand-700 hover:underline" disabled={loading}
              onClick={() => {
                setUseSample(true);
                setErrors({});
              }}>
              نمونهٔ مرکز تهران
            </button>
          )}
          <p className="text-xs text-slate-500" dir="ltr">
            {maxTileIndex
              ? `Valid range for z=${parsedZ}: 0 <= x, y < ${maxTileIndex}`
              : 'Tile coordinate rule: 0 <= z <= 20 and 0 <= x, y < 2^z'}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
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
