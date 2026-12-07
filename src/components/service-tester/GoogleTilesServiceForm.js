'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import {
  getGoogleTileLayerConfig,
  GOOGLE_TILE_LAYERS,
  MAX_GOOGLE_TILE_ZOOM,
  MIN_GOOGLE_TILE_ZOOM,
  validateAndBuildGoogleTileRequest,
} from '@/lib/google-tiles-validation';

export default function GoogleTilesServiceForm({
  loading,
  hasToken,
  onLayerChange,
  onSubmit,
}) {
  const [layerId, setLayerId] = useState('street');
  const [z, setZ] = useState('12');
  const [x, setX] = useState('2632');
  const [y, setY] = useState('1613');
  const [errors, setErrors] = useState({});

  const endpointPreview = useMemo(() => {
    const config = getGoogleTileLayerConfig(layerId) || GOOGLE_TILE_LAYERS[0];
    const zPart = z.trim() || '{z}';
    const xPart = x.trim() || '{x}';
    const yPart = y.trim() || '{y}';
    return `/raster/xyz/1.0.0/${config.layerCode}/${zPart}/${xPart}/${yPart}.png`;
  }, [layerId, z, x, y]);

  const maxCoordHint = useMemo(() => {
    const parsedZ = Number(z.trim());
    if (!Number.isInteger(parsedZ) || parsedZ < MIN_GOOGLE_TILE_ZOOM || parsedZ > MAX_GOOGLE_TILE_ZOOM) {
      return null;
    }
    return 2 ** parsedZ;
  }, [z]);

  const handleSelectLayer = (nextLayerId) => {
    setLayerId(nextLayerId);
    setErrors({});
    onLayerChange?.(getGoogleTileLayerConfig(nextLayerId));
  };

  const handleReset = () => {
    setZ('');
    setX('');
    setY('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = { layerId, z, x, y };
    const validation = validateAndBuildGoogleTileRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Layer Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700 block">
          انتخاب نوع لایه Google Tile
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {GOOGLE_TILE_LAYERS.map((layer) => {
            const active = layerId === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => handleSelectLayer(layer.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-[#1e3a5f]/50'
                }`}
              >
                <div className="font-semibold">{layer.faLabel}</div>
                <div
                  className={`text-[10px] mt-0.5 font-mono truncate ${
                    active ? 'text-white/80' : 'text-gray-500'
                  }`}
                  dir="ltr"
                >
                  {layer.layerCode}
                </div>
              </button>
            );
          })}
        </div>
        {errors.layerId && <p className="text-xs text-red-600">{errors.layerId}</p>}
      </div>

      {/* Z / X / Y Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="gtile-z" className="text-sm font-medium text-gray-700">
            Zoom (<span className="font-mono text-xs" dir="ltr">z</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="gtile-z"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={z}
            onChange={(e) => {
              setZ(e.target.value);
              if (errors.z || errors.x || errors.y) {
                setErrors((prev) => ({ ...prev, z: undefined, x: undefined, y: undefined }));
              }
            }}
            placeholder="0 - 20"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
              errors.z ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
          {errors.z && <p className="text-[11px] text-red-600">{errors.z}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="gtile-x" className="text-sm font-medium text-gray-700">
            X (<span className="font-mono text-xs" dir="ltr">x</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="gtile-x"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={x}
            onChange={(e) => {
              setX(e.target.value);
              if (errors.x) setErrors((prev) => ({ ...prev, x: undefined }));
            }}
            placeholder="2632"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
              errors.x ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
          {errors.x && <p className="text-[11px] text-red-600">{errors.x}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="gtile-y" className="text-sm font-medium text-gray-700">
            Y (<span className="font-mono text-xs" dir="ltr">y</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="gtile-y"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={y}
            onChange={(e) => {
              setY(e.target.value);
              if (errors.y) setErrors((prev) => ({ ...prev, y: undefined }));
            }}
            placeholder="1613"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] ${
              errors.y ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white'
            }`}
          />
          {errors.y && <p className="text-[11px] text-red-600">{errors.y}</p>}
        </div>
      </div>

      {maxCoordHint !== null && (
        <p className="text-[11px] text-gray-500" dir="ltr">
          Allowed range for z={z.trim()}: 0 &lt;= x, y &lt; {maxCoordHint}
        </p>
      )}

      {/* Live Endpoint Preview */}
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

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button type="submit" loading={loading} disabled={loading || !hasToken}>
          دریافت کاشی (Tile)
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
