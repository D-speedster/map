'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import {
  SEARCH_FILTER_OPTIONS,
  SEARCH_SELECT_OPTIONS,
  validateAndBuildSearchPayload,
} from '@/lib/search-validation';

export default function SearchServiceForm({ loading, hasToken, onSubmit }) {
  const [text, setText] = useState('');
  const [selectValues, setSelectValues] = useState([]);
  const [filterType, setFilterType] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [polygon, setPolygon] = useState('');
  const [errors, setErrors] = useState({});

  const coordsRequired =
    selectValues.includes('nearby') ||
    filterType === 'distance' ||
    filterValue.toLowerCase().includes('distance');

  const showPolygon = filterType === 'polygon';

  const toggleSelectOption = (option) => {
    setSelectValues((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
    if (errors.lat || errors.lon) {
      setErrors((prev) => ({ ...prev, lat: undefined, lon: undefined }));
    }
  };

  const handleFilterTypeChange = (e) => {
    const nextType = e.target.value;
    setFilterType(nextType);
    if (!nextType) {
      setFilterValue('');
      setPolygon('');
    }
    setErrors((prev) => ({
      ...prev,
      filter$: undefined,
      polygon: undefined,
      lat: undefined,
      lon: undefined,
    }));
  };

  const handleReset = () => {
    setText('');
    setSelectValues([]);
    setFilterType('');
    setFilterValue('');
    setLat('');
    setLon('');
    setPolygon('');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      text,
      selectValues,
      filterType,
      filter$: filterValue,
      lat,
      lon,
      ...(showPolygon ? { polygon } : {}),
    };

    const validation = validateAndBuildSearchPayload(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* متن جست‌وجو */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="search-text" className="text-sm font-medium text-slate-700">
          متن جست‌وجو (text)
          <span className="text-red-500 mr-1">*</span>
        </label>
        <textarea
          id="search-text"
          rows={2}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (errors.text) setErrors((prev) => ({ ...prev, text: undefined }));
          }}
          placeholder="میدان آزادی تهران"
          className={`w-full px-3 py-2 rounded-lg border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-plum-400 focus:border-transparent resize-y ${
            errors.text ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
          }`}
        />
        {errors.text && <p className="text-xs text-red-600">{errors.text}</p>}
      </div>

      {/* نوع موجودیت (select$) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-slate-700">
            نوع موجودیت (<span className="font-mono text-xs" dir="ltr">select$</span>)
          </label>
          {selectValues.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectValues([])}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              پاک کردن انتخاب‌ها
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {SEARCH_SELECT_OPTIONS.map((option) => {
            const active = selectValues.includes(option);
            return (
              <button
                key={option}
                type="button"
                onClick={() => toggleSelectOption(option)}
                dir="ltr"
                className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
        {selectValues.length > 0 && (
          <p className="text-xs text-slate-500 font-mono" dir="ltr">
            select$ = &quot;{selectValues.join(',')}&quot;
          </p>
        )}
        {errors.select$ && <p className="text-xs text-red-600">{errors.select$}</p>}
      </div>

      {/* فیلتر (filter$) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="search-filter-type" className="text-sm font-medium text-slate-700">
            نوع فیلتر (<span className="font-mono text-xs" dir="ltr">filter$</span>)
          </label>
          <select
            id="search-filter-type"
            value={filterType}
            onChange={handleFilterTypeChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="">بدون فیلتر</option>
            {SEARCH_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {filterType && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="search-filter-value" className="text-sm font-medium text-slate-700">
              مقدار <span className="font-mono text-xs" dir="ltr">filter$</span>
            </label>
            <input
              id="search-filter-value"
              type="text"
              dir="ltr"
              value={filterValue}
              onChange={(e) => {
                setFilterValue(e.target.value);
                if (errors.filter$) setErrors((prev) => ({ ...prev, filter$: undefined }));
              }}
              placeholder={`مقدار دقیق filter$ برای ${filterType}`}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
            />
          </div>
        )}
      </div>
      {filterType && (
        <p className="text-xs text-slate-500 -mt-2">
          مقدار <span className="font-mono" dir="ltr">filter$</span> بدون تغییر ساختار یا افزودن عملگر حدسی ارسال می‌شود.
        </p>
      )}
      {errors.filter$ && <p className="text-xs text-red-600">{errors.filter$}</p>}

      {/* مختصات جغرافیایی (lat, lon) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="search-lat" className="text-sm font-medium text-slate-700">
            عرض جغرافیایی (lat)
            {coordsRequired && <span className="text-red-500 mr-1">*</span>}
          </label>
          <input
            id="search-lat"
            type="number"
            step="any"
            dir="ltr"
            value={lat}
            onChange={(e) => {
              setLat(e.target.value);
              if (errors.lat) setErrors((prev) => ({ ...prev, lat: undefined }));
            }}
            placeholder="35.6997"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lat ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lat && <p className="text-xs text-red-600">{errors.lat}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="search-lon" className="text-sm font-medium text-slate-700">
            طول جغرافیایی (lon)
            {coordsRequired && <span className="text-red-500 mr-1">*</span>}
          </label>
          <input
            id="search-lon"
            type="number"
            step="any"
            dir="ltr"
            value={lon}
            onChange={(e) => {
              setLon(e.target.value);
              if (errors.lon) setErrors((prev) => ({ ...prev, lon: undefined }));
            }}
            placeholder="51.3380"
            className={`w-full px-3 py-2 rounded-lg border text-sm font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.lon ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.lon && <p className="text-xs text-red-600">{errors.lon}</p>}
        </div>
      </div>

      {/* GeoJSON Polygon */}
      {showPolygon && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="search-polygon" className="text-sm font-medium text-slate-700">
            ساختار GeoJSON (<span className="font-mono text-xs" dir="ltr">polygon</span>)
            <span className="text-red-500 mr-1">*</span>
          </label>
          <textarea
            id="search-polygon"
            rows={5}
            dir="ltr"
            value={polygon}
            onChange={(e) => {
              setPolygon(e.target.value);
              if (errors.polygon) setErrors((prev) => ({ ...prev, polygon: undefined }));
            }}
            placeholder='{"type":"Polygon","coordinates":[[[51.3,35.6],[51.4,35.6],[51.4,35.7],[51.3,35.7],[51.3,35.6]]]}'
            className={`w-full px-3 py-2 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
              errors.polygon ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
            }`}
          />
          {errors.polygon && <p className="text-xs text-red-600">{errors.polygon}</p>}
        </div>
      )}

      {/* دکمه‌های عملیات */}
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
