'use client';

import { useMemo, useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import {
  MAP_SERVICES,
  SERVICE_CATEGORIES,
  SERVICE_STATUS_META,
  SERVICE_TEST_STATUS,
} from '@/data/mapServices';

export default function ServiceList({ selectedServiceId, serviceStatuses, onSelectService }) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('همه دسته‌ها');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  const filteredServices = useMemo(() => {
    const query = search.trim().toLowerCase();
    return MAP_SERVICES.filter((service) => {
      const matchesSearch =
        !query ||
        service.faName.toLowerCase().includes(query) ||
        service.enName.toLowerCase().includes(query) ||
        service.description.toLowerCase().includes(query);

      const matchesCategory =
        selectedCategory === 'همه دسته‌ها' || service.category === selectedCategory;

      const matchesAvailability =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'active' && service.enabled) ||
        (availabilityFilter === 'coming_soon' && service.comingSoon);

      return matchesSearch && matchesCategory && matchesAvailability;
    });
  }, [search, selectedCategory, availabilityFilter]);

  return (
    <section className="space-y-4">
      {/* Header & Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">فهرست سرویس‌های Map.ir</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              نمایش {filteredServices.length} از {MAP_SERVICES.length} سرویس
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجو نام فارسی، انگلیسی..."
                className="w-full sm:w-64 pr-9 pl-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] focus:border-transparent"
              />
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              aria-label="فیلتر دسته‌بندی"
            >
              {SERVICE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              aria-label="فیلتر وضعیت"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">سرویس‌های فعال</option>
              <option value="coming_soon">به‌زودی</option>
            </select>
          </div>
        </div>

        {/* Services Grid */}
        {filteredServices.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-gray-200 rounded-xl bg-gray-50/50">
            <p className="text-sm font-medium text-gray-600">سرویسی با این مشخصات یافت نشد.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('همه دسته‌ها');
                setAvailabilityFilter('all');
              }}
              className="mt-2 text-xs text-[#1e3a5f] hover:underline font-medium"
            >
              پاک کردن فیلترها
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredServices.map((service) => {
              const isSelected = selectedServiceId === service.id;
              const statusKey = serviceStatuses[service.id] || SERVICE_TEST_STATUS.UNTESTED;
              const statusMeta = SERVICE_STATUS_META[statusKey] || SERVICE_STATUS_META[SERVICE_TEST_STATUS.UNTESTED];

              return (
                <div
                  key={service.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-200 ${
                    !service.enabled
                      ? 'bg-gray-50/80 border-gray-200 opacity-75'
                      : isSelected
                      ? 'bg-[#1e3a5f]/[0.03] border-[#1e3a5f] ring-2 ring-[#1e3a5f]/20 shadow-sm'
                      : 'bg-white border-gray-200 hover:border-[#1e3a5f]/40 hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h3 className="font-bold text-gray-900 text-sm leading-snug">
                          {service.faName}
                        </h3>
                        <p className="text-xs font-mono text-gray-500 mt-0.5" dir="ltr">
                          {service.enName}
                        </p>
                      </div>

                      {service.comingSoon ? (
                        <Badge variant="warning">به‌زودی</Badge>
                      ) : (
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      )}
                    </div>

                    <p className="text-xs text-gray-600 leading-relaxed mb-4">
                      {service.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-gray-400">{service.category}</span>
                    <Button
                      size="sm"
                      variant={isSelected ? 'primary' : 'secondary'}
                      disabled={!service.enabled || service.comingSoon}
                      onClick={() => onSelectService(service)}
                    >
                      {service.comingSoon
                        ? 'غیرفعال'
                        : isSelected
                        ? 'در حال مشاهده'
                        : 'تست سرویس'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
