'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { validateAndBuildDistanceMatrixRequest } from '@/lib/distance-matrix-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_ORIGINS = () => [{ id: 'a', lat: '', lon: '' }];
const INITIAL_DESTINATIONS = () => [{ id: 'b', lat: '', lon: '' }];

function PointListSection({
  title,
  paramName,
  prefix,
  points,
  errors,
  onChangePoint,
  onAddPoint,
  onRemovePoint,
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-700">
          {title} (<span className="font-mono text-xs" dir="ltr">{paramName}</span>)
          <span className="text-red-500 mr-1">*</span>
        </label>
        <span className="text-xs text-slate-500 font-mono" dir="ltr">
          ID,lat,lon
        </span>
      </div>

      {errors[prefix] && <p className="text-xs text-red-600">{errors[prefix]}</p>}

      <div className="space-y-2.5">
        {points.map((point, index) => {
          const idErr = errors[`${prefix}_${index}_id`];
          const latErr = errors[`${prefix}_${index}_lat`];
          const lonErr = errors[`${prefix}_${index}_lon`];

          return (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  نقطه {toPersianDigits(index + 1)}
                </span>
                {points.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemovePoint(index)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`${prefix}-${index}-id`} className="text-xs text-slate-700">
                    شناسه (<span className="font-mono" dir="ltr">ID</span>)
                  </label>
                  <input
                    id={`${prefix}-${index}-id`}
                    type="text"
                    dir="ltr"
                    value={point.id}
                    onChange={(e) => onChangePoint(index, 'id', e.target.value)}
                    placeholder="a"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                      idErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                    }`}
                  />
                  {idErr && <p className="text-xs text-red-600">{idErr}</p>}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={`${prefix}-${index}-lat`} className="text-xs text-slate-700">
                    عرض (<span className="font-mono" dir="ltr">Latitude</span>)
                  </label>
                  <input
                    id={`${prefix}-${index}-lat`}
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={point.lat}
                    onChange={(e) => onChangePoint(index, 'lat', e.target.value)}
                    placeholder="35.706826"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                      latErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                    }`}
                  />
                  {latErr && <p className="text-xs text-red-600">{latErr}</p>}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor={`${prefix}-${index}-lon`} className="text-xs text-slate-700">
                    طول (<span className="font-mono" dir="ltr">Longitude</span>)
                  </label>
                  <input
                    id={`${prefix}-${index}-lon`}
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={point.lon}
                    onChange={(e) => onChangePoint(index, 'lon', e.target.value)}
                    placeholder="51.347341"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400 ${
                      lonErr ? 'border-red-400 bg-red-50' : 'border-slate-300 bg-white'
                    }`}
                  />
                  {lonErr && <p className="text-xs text-red-600">{lonErr}</p>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAddPoint}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-brand-600/40 text-xs font-medium text-brand-700 hover:bg-brand-600/5 transition-colors"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        افزودن {title === 'مبدأها' ? 'مبدأ' : 'مقصد'} جدید
      </button>
    </div>
  );
}

export default function DistanceMatrixServiceForm({ loading, hasToken, onSubmit }) {
  const [origins, setOrigins] = useState(INITIAL_ORIGINS);
  const [destinations, setDestinations] = useState(INITIAL_DESTINATIONS);
  const [sorted, setSorted] = useState(true);
  const [filterType, setFilterType] = useState('distance');
  const [errors, setErrors] = useState({});

  const queryPreview = useMemo(() => {
    const formatList = (list) =>
      list
        .map(
          (p) =>
            `${p.id.trim() || '{id}'},${p.lat.trim() || '{lat}'},${p.lon.trim() || '{lon}'}`
        )
        .join('|');
    return `/distancematrix?origins=${formatList(origins)}&destinations=${formatList(
      destinations
    )}&sorted=${sorted}&$filter=type eq ${filterType}`;
  }, [origins, destinations, sorted, filterType]);

  const updateListPoint = (setter, prefix, index, field, value) => {
    setter((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, [field]: value } : p))
    );
    const key = `${prefix}_${index}_${field}`;
    if (errors[key] || errors[prefix]) {
      setErrors((prev) => ({ ...prev, [key]: undefined, [prefix]: undefined }));
    }
  };

  const handleReset = () => {
    setOrigins(INITIAL_ORIGINS());
    setDestinations(INITIAL_DESTINATIONS());
    setSorted(true);
    setFilterType('distance');
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = {
      origins,
      destinations,
      sorted,
      filterType,
    };

    const validation = validateAndBuildDistanceMatrixRequest(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Origins */}
      <PointListSection
        title="مبدأها"
        paramName="origins"
        prefix="origins"
        points={origins}
        errors={errors}
        onChangePoint={(idx, field, val) =>
          updateListPoint(setOrigins, 'origins', idx, field, val)
        }
        onAddPoint={() =>
          setOrigins((prev) => [
            ...prev,
            { id: String.fromCharCode(97 + (prev.length % 26)), lat: '', lon: '' },
          ])
        }
        onRemovePoint={(idx) => {
          if (origins.length <= 1) return;
          setOrigins((prev) => prev.filter((_, i) => i !== idx));
          setErrors({});
        }}
      />

      {/* Destinations */}
      <PointListSection
        title="مقصدها"
        paramName="destinations"
        prefix="destinations"
        points={destinations}
        errors={errors}
        onChangePoint={(idx, field, val) =>
          updateListPoint(setDestinations, 'destinations', idx, field, val)
        }
        onAddPoint={() =>
          setDestinations((prev) => [
            ...prev,
            { id: String.fromCharCode(98 + (prev.length % 25)), lat: '', lon: '' },
          ])
        }
        onRemovePoint={(idx) => {
          if (destinations.length <= 1) return;
          setDestinations((prev) => prev.filter((_, i) => i !== idx));
          setErrors({});
        }}
      />

      {/* Filter Type & Sorted */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700">
            نوع خروجی (<span className="font-mono" dir="ltr">$filter</span>)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'distance', label: 'فاصله (Distance)' },
              { id: 'duration', label: 'زمان (Duration)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  filterType === opt.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-600/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {errors.filterType && <p className="text-xs text-red-600">{errors.filterType}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="dm-sorted" className="text-xs font-medium text-slate-700">
            مرتب‌سازی نتایج (<span className="font-mono" dir="ltr">sorted</span>)
          </label>
          <select
            id="dm-sorted"
            dir="ltr"
            value={String(sorted)}
            onChange={(e) => setSorted(e.target.value === 'true')}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
          {errors.sorted && <p className="text-xs text-red-600">{errors.sorted}</p>}
        </div>
      </div>

      {/* Query Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش Query نهایی:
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
          ارسال درخواست
        </Button>
        <Button type="button" variant="secondary" onClick={handleReset} disabled={loading}>
          پاک کردن فرم
        </Button>
      </div>
    </form>
  );
}
