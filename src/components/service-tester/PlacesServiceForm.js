'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { PLACES_SUBCATEGORIES } from '@/data/placesTypes';
import {
  getPlacesModeConfig,
  MAX_PLACES_BUFFER,
  MAX_PLACES_TOP,
  PLACES_MODES,
  validateAndBuildPlacesRequest,
} from '@/lib/places-validation';
import { toPersianDigits } from '@/lib/jalali';

export default function PlacesServiceForm({ loading, hasToken, onModeChange, onSubmit }) {
  const [modeId, setModeId] = useState('air-nearest');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [subcategory, setSubcategory] = useState('school');
  const [subcategorySearch, setSubcategorySearch] = useState('');
  const [buffer, setBuffer] = useState('15000');
  const [sort, setSort] = useState('true');
  const [top, setTop] = useState('20');
  const [skip, setSkip] = useState('0');
  const [errors, setErrors] = useState({});

  const currentMode = getPlacesModeConfig(modeId);
  const needsBuffer = modeId === 'count' || modeId === 'list';
  const isList = modeId === 'list';

  const filteredSubcategories = useMemo(() => {
    const q = subcategorySearch.trim().toLowerCase();
    if (!q) return PLACES_SUBCATEGORIES;
    return PLACES_SUBCATEGORIES.filter(
      (item) =>
        item.definition.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
    );
  }, [subcategorySearch]);

  const queryPreview = useMemo(() => {
    const latVal = lat.trim() || '{lat}';
    const lonVal = lon.trim() || '{lon}';
    const catVal = subcategory || '{subcategory}';
    let filterExpr = `lat eq ${latVal} and lon eq ${lonVal} and subcategory eq ${catVal}`;
    if (needsBuffer) {
      filterExpr += ` and buffer eq ${buffer.trim() || '{buffer}'}`;
    }
    if (isList) {
      filterExpr += ` and sort eq ${sort}`;
    }
    const base = currentMode?.endpoint || '/places/air-nearest';
    if (isList) {
      return `${base}?$skip=${skip.trim() || '0'}&$top=${top.trim() || '20'}&$filter=${filterExpr}`;
    }
    return `${base}?$filter=${filterExpr}`;
  }, [currentMode, modeId, lat, lon, subcategory, needsBuffer, buffer, isList, sort, top, skip]);

  const handleSelectMode = (nextModeId) => {
    setModeId(nextModeId);
    setErrors({});
    onModeChange?.(getPlacesModeConfig(nextModeId));
  };

  const handleReset = () => {
    setLat('');
    setLon('');
    setSubcategory('school');
    setSubcategorySearch('');
    setBuffer('15000');
    setSort('true');
    setTop('20');
    setSkip('0');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      modeId,
      lat,
      lon,
      subcategory,
      ...(needsBuffer ? { buffer } : {}),
      ...(isList ? { sort, top, skip } : {}),
    };

    const validation = validateAndBuildPlacesRequest(rawParams);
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
          انتخاب نوع عملیات Places
          <span className="text-red-500 mr-1">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          {PLACES_MODES.map((mode) => {
            const active = modeId === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleSelectMode(mode.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border text-right transition-colors ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                }`}
              >
                <div className="font-semibold" dir="ltr">
                  {mode.label}
                </div>
                <div
                  className={`text-xs mt-0.5 ${
                    active ? 'text-white/80' : 'text-slate-500'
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

      {/* Lat & Lon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="places-lat" className="text-sm font-medium text-slate-700">
            عرض جغرافیایی (<span className="font-mono text-xs" dir="ltr">lat</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="places-lat"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lat}
            onChange={(e) => {
              setLat(e.target.value);
              if (errors.lat) setErrors((prev) => ({ ...prev, lat: undefined }));
            }}
            placeholder="35.599566"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lat ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lat && <p className="text-xs text-red-600">{errors.lat}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="places-lon" className="text-sm font-medium text-slate-700">
            طول جغرافیایی (<span className="font-mono text-xs" dir="ltr">lon</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="places-lon"
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={lon}
            onChange={(e) => {
              setLon(e.target.value);
              if (errors.lon) setErrors((prev) => ({ ...prev, lon: undefined }));
            }}
            placeholder="51.435220"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lon ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lon && <p className="text-xs text-red-600">{errors.lon}</p>}
        </div>
      </div>

      {/* Subcategory Selector */}
      <div className="space-y-2">
        <label htmlFor="places-subcategory" className="text-sm font-medium text-slate-700 block">
          نوع مکان (<span className="font-mono text-xs" dir="ltr">subcategory</span>)
          <span className="text-red-500 mr-1">*</span>
        </label>
        <input
          type="text"
          value={subcategorySearch}
          onChange={(e) => setSubcategorySearch(e.target.value)}
          placeholder="جست‌وجو در دسته‌ها (مثلاً مدرسه یا school)..."
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-plum-400"
        />
        <select
          id="places-subcategory"
          value={subcategory}
          onChange={(e) => {
            setSubcategory(e.target.value);
            if (errors.subcategory) {
              setErrors((prev) => ({ ...prev, subcategory: undefined }));
            }
          }}
          className={`w-full px-3 py-2 rounded-lg border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400 ${
            errors.subcategory ? 'border-red-400 bg-red-50' : 'border-slate-300'
          }`}
        >
          {filteredSubcategories.length === 0 ? (
            <option value="">موردی یافت نشد</option>
          ) : (
            filteredSubcategories.map((item) => (
              <option key={item.type} value={item.type}>
                {item.definition} ({item.type})
              </option>
            ))
          )}
        </select>
        {errors.subcategory && <p className="text-xs text-red-600">{errors.subcategory}</p>}
      </div>

      {/* Conditional Parameters: buffer (count & list) */}
      {needsBuffer && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="places-buffer" className="text-sm font-medium text-slate-700">
            شعاع جست‌وجو بر حسب متر (<span className="font-mono text-xs" dir="ltr">buffer</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <input
            id="places-buffer"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={buffer}
            onChange={(e) => {
              setBuffer(e.target.value);
              if (errors.buffer) setErrors((prev) => ({ ...prev, buffer: undefined }));
            }}
            placeholder={`حداکثر ${toPersianDigits(MAX_PLACES_BUFFER)}`}
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.buffer ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.buffer && <p className="text-xs text-red-600">{errors.buffer}</p>}
        </div>
      )}

      {/* Conditional Parameters: sort, top, skip (list only) */}
      {isList && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="places-sort" className="text-xs font-medium text-slate-700">
              مرتب‌سازی (<span className="font-mono" dir="ltr">sort</span>)
            </label>
            <select
              id="places-sort"
              dir="ltr"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                if (errors.sort) setErrors((prev) => ({ ...prev, sort: undefined }));
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
            {errors.sort && <p className="text-xs text-red-600">{errors.sort}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="places-top" className="text-xs font-medium text-slate-700">
              تعداد رکورد (<span className="font-mono" dir="ltr">$top</span>)
            </label>
            <input
              id="places-top"
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={top}
              onChange={(e) => {
                setTop(e.target.value);
                if (errors.top) setErrors((prev) => ({ ...prev, top: undefined }));
              }}
              placeholder={`۱ تا ${toPersianDigits(MAX_PLACES_TOP)}`}
              className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.top ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.top && <p className="text-xs text-red-600">{errors.top}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="places-skip" className="text-xs font-medium text-slate-700">
              رکوردهای ردشده (<span className="font-mono" dir="ltr">$skip</span>)
            </label>
            <input
              id="places-skip"
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={skip}
              onChange={(e) => {
                setSkip(e.target.value);
                if (errors.skip) setErrors((prev) => ({ ...prev, skip: undefined }));
              }}
              placeholder="0"
              className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                errors.skip ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
              }`}
            />
            {errors.skip && <p className="text-xs text-red-600">{errors.skip}</p>}
          </div>
        </div>
      )}

      {/* Resolved Endpoint Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش Query و Endpoint نهایی:
        </span>
        <div
          className="text-xs font-mono text-slate-800 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
          dir="ltr"
        >
          {queryPreview}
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
