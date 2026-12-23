'use client';

import { useMemo, useState } from 'react';
import Button from '@/components/ui/Button';
import { validateAndBuildCvrpPayload } from '@/lib/cvrp-validation';
import { toPersianDigits } from '@/lib/jalali';

const INITIAL_VEHICLE_TYPES = () => [{ type_id: 'van', capacity: '10' }];

const INITIAL_VEHICLES = () => [
  {
    vehicle_id: 'v1',
    type_id: 'van',
    earliest_start: '08:00:00',
    latest_end: '18:00:00',
    return_to_depot: true,
    start_address: { location_id: 'depot_1', type: 'Point', lon: '', lat: '' },
  },
];

const INITIAL_SERVICES = () => [
  {
    id: 's1',
    name: 'سفارش ۱',
    duration: '300',
    size: '2',
    address: { location_id: 'loc_1', type: 'Point', lon: '', lat: '' },
  },
];

export default function CvrpServiceForm({ loading, hasToken, onSubmit }) {
  const [vehicleTypes, setVehicleTypes] = useState(INITIAL_VEHICLE_TYPES);
  const [vehicles, setVehicles] = useState(INITIAL_VEHICLES);
  const [services, setServices] = useState(INITIAL_SERVICES);
  const [errors, setErrors] = useState({});

  const buildRawParams = () => ({
    vehicle_types: vehicleTypes,
    vehicles: vehicles.map((v) => ({
      ...v,
      start_address: {
        location_id: v.start_address.location_id,
        type: v.start_address.type,
        coordinates: [v.start_address.lon, v.start_address.lat],
      },
    })),
    services: services.map((s) => ({
      ...s,
      address: {
        location_id: s.address.location_id,
        type: s.address.type,
        coordinates: [s.address.lon, s.address.lat],
      },
    })),
  });

  const payloadPreview = useMemo(() => {
    const raw = buildRawParams();
    const checked = validateAndBuildCvrpPayload(raw);
    return JSON.stringify(checked.isValid ? checked.payload : raw, null, 2);
  }, [vehicleTypes, vehicles, services]);

  const handleReset = () => {
    setVehicleTypes(INITIAL_VEHICLE_TYPES());
    setVehicles(INITIAL_VEHICLES());
    setServices(INITIAL_SERVICES());
    setErrors({});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rawParams = buildRawParams();
    const validation = validateAndBuildCvrpPayload(rawParams);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(rawParams);
  };

  const updateVehicleType = (index, field, value) => {
    setVehicleTypes((prev) =>
      prev.map((vt, i) => (i === index ? { ...vt, [field]: value } : vt))
    );
    setErrors((prev) => ({
      ...prev,
      [`vt_${index}_${field}`]: undefined,
      vehicle_types: undefined,
    }));
  };

  const updateVehicle = (index, field, value) => {
    setVehicles((prev) =>
      prev.map((v, i) => (i === index ? { ...v, [field]: value } : v))
    );
    setErrors((prev) => ({
      ...prev,
      [`v_${index}_${field}`]: undefined,
      vehicles: undefined,
    }));
  };

  const updateVehicleAddress = (index, field, value) => {
    setVehicles((prev) =>
      prev.map((v, i) =>
        i === index
          ? { ...v, start_address: { ...v.start_address, [field]: value } }
          : v
      )
    );
    setErrors((prev) => ({
      ...prev,
      [`v_${index}_address_${field}`]: undefined,
    }));
  };

  const updateService = (index, field, value) => {
    setServices((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
    setErrors((prev) => ({
      ...prev,
      [`s_${index}_${field}`]: undefined,
      services: undefined,
    }));
  };

  const updateServiceAddress = (index, field, value) => {
    setServices((prev) =>
      prev.map((s, i) =>
        i === index
          ? { ...s, address: { ...s.address, [field]: value } }
          : s
      )
    );
    setErrors((prev) => ({
      ...prev,
      [`s_${index}_address_${field}`]: undefined,
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {/* 1. Vehicle Types */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-slate-800">
            انواع خودرو (<span className="font-mono text-xs" dir="ltr">vehicle_types</span>)
          </label>
          <button
            type="button"
            onClick={() =>
              setVehicleTypes((prev) => [
                ...prev,
                { type_id: `type_${prev.length + 1}`, capacity: '10' },
              ])
            }
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            + افزودن نوع خودرو
          </button>
        </div>

        {errors.vehicle_types && <p className="text-xs text-red-600">{errors.vehicle_types}</p>}

        <div className="space-y-2">
          {vehicleTypes.map((vt, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">نوع خودرو {toPersianDigits(idx + 1)}</span>
                {vehicleTypes.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVehicleTypes((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-xs text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">type_id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={vt.type_id}
                    onChange={(e) => updateVehicleType(idx, 'type_id', e.target.value)}
                    placeholder="van"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`vt_${idx}_type_id`] && (
                    <p className="text-xs text-red-600">{errors[`vt_${idx}_type_id`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600">
                    ظرفیت (<span className="font-mono" dir="ltr">capacity</span> با کاما)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={vt.capacity}
                    onChange={(e) => updateVehicleType(idx, 'capacity', e.target.value)}
                    placeholder="10,20"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`vt_${idx}_capacity`] && (
                    <p className="text-xs text-red-600">{errors[`vt_${idx}_capacity`]}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Vehicles */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-slate-800">
            خودروها (<span className="font-mono text-xs" dir="ltr">vehicles</span>)
          </label>
          <button
            type="button"
            onClick={() =>
              setVehicles((prev) => [
                ...prev,
                {
                  vehicle_id: `v${prev.length + 1}`,
                  type_id: vehicleTypes[0]?.type_id || 'van',
                  earliest_start: '08:00:00',
                  latest_end: '18:00:00',
                  return_to_depot: true,
                  start_address: {
                    location_id: `depot_${prev.length + 1}`,
                    type: 'Point',
                    lon: '',
                    lat: '',
                  },
                },
              ])
            }
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            + افزودن خودرو
          </button>
        </div>

        {errors.vehicles && <p className="text-xs text-red-600">{errors.vehicles}</p>}

        <div className="space-y-2.5">
          {vehicles.map((v, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">خودرو {toPersianDigits(idx + 1)}</span>
                {vehicles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setVehicles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">vehicle_id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.vehicle_id}
                    onChange={(e) => updateVehicle(idx, 'vehicle_id', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_vehicle_id`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_vehicle_id`]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">type_id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.type_id}
                    onChange={(e) => updateVehicle(idx, 'type_id', e.target.value)}
                    placeholder="van"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_type_id`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_type_id`]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">return_to_depot</label>
                  <select
                    dir="ltr"
                    value={String(v.return_to_depot)}
                    onChange={(e) =>
                      updateVehicle(idx, 'return_to_depot', e.target.value === 'true')
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                  {errors[`v_${idx}_return_to_depot`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_return_to_depot`]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">earliest_start (HH:mm:ss)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.earliest_start}
                    onChange={(e) => updateVehicle(idx, 'earliest_start', e.target.value)}
                    placeholder="08:00:00"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_earliest_start`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_earliest_start`]}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">latest_end (HH:mm:ss)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.latest_end}
                    onChange={(e) => updateVehicle(idx, 'latest_end', e.target.value)}
                    placeholder="18:00:00"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_latest_end`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_latest_end`]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">location_id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.start_address.location_id}
                    onChange={(e) => updateVehicleAddress(idx, 'location_id', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_address_location_id`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_address_location_id`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">type</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={v.start_address.type}
                    onChange={(e) => updateVehicleAddress(idx, 'type', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_address_type`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_address_type`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">longitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={v.start_address.lon}
                    onChange={(e) => updateVehicleAddress(idx, 'lon', e.target.value)}
                    placeholder="51.3890"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_address_lon`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_address_lon`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">latitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={v.start_address.lat}
                    onChange={(e) => updateVehicleAddress(idx, 'lat', e.target.value)}
                    placeholder="35.6892"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`v_${idx}_address_lat`] && (
                    <p className="text-xs text-red-600">{errors[`v_${idx}_address_lat`]}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Services */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-slate-800">
            سفارش‌ها (<span className="font-mono text-xs" dir="ltr">services</span>)
          </label>
          <button
            type="button"
            onClick={() =>
              setServices((prev) => [
                ...prev,
                {
                  id: `s${prev.length + 1}`,
                  name: `سفارش ${prev.length + 1}`,
                  duration: '300',
                  size: '1',
                  address: {
                    location_id: `loc_${prev.length + 1}`,
                    type: 'Point',
                    lon: '',
                    lat: '',
                  },
                },
              ])
            }
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            + افزودن سفارش
          </button>
        </div>

        {errors.services && <p className="text-xs text-red-600">{errors.services}</p>}

        <div className="space-y-2.5">
          {services.map((svc, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">سفارش {toPersianDigits(idx + 1)}</span>
                {services.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setServices((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 hover:underline"
                  >
                    حذف
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={svc.id}
                    onChange={(e) => updateService(idx, 'id', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_id`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_id`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">name</label>
                  <input
                    type="text"
                    value={svc.name}
                    onChange={(e) => updateService(idx, 'name', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  {errors[`s_${idx}_name`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_name`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">duration</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={svc.duration}
                    onChange={(e) => updateService(idx, 'duration', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_duration`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_duration`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">size (با کاما)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={svc.size}
                    onChange={(e) => updateService(idx, 'size', e.target.value)}
                    placeholder="2,5"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_size`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_size`]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">location_id</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={svc.address.location_id}
                    onChange={(e) => updateServiceAddress(idx, 'location_id', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_address_location_id`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_address_location_id`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">type</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={svc.address.type}
                    onChange={(e) => updateServiceAddress(idx, 'type', e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_address_type`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_address_type`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">longitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={svc.address.lon}
                    onChange={(e) => updateServiceAddress(idx, 'lon', e.target.value)}
                    placeholder="51.4000"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_address_lon`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_address_lon`]}</p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-slate-600" dir="ltr">latitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={svc.address.lat}
                    onChange={(e) => updateServiceAddress(idx, 'lat', e.target.value)}
                    placeholder="35.7000"
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                  {errors[`s_${idx}_address_lat`] && (
                    <p className="text-xs text-red-600">{errors[`s_${idx}_address_lat`]}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* JSON Payload Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
        <span className="text-xs font-medium text-slate-500 block">
          پیش‌نمایش بدنه JSON نهایی:
        </span>
        <pre
          className="text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg p-2.5 max-h-40 overflow-auto"
          dir="ltr"
        >
          {payloadPreview}
        </pre>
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
