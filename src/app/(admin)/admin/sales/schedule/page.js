'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import ScheduleSummaryCards from '@/components/sales/schedule/ScheduleSummaryCards';
import JalaliMonthCalendar from '@/components/sales/schedule/JalaliMonthCalendar';
import ExpiringSubscriptionsTable from '@/components/sales/schedule/ExpiringSubscriptionsTable';
import { getTehranTodayJalaali, JALALI_MONTHS, toPersianDigits } from '@/lib/jalali';

export default function SalesSchedulePage() {
  const initialToday = useMemo(() => getTehranTodayJalaali(), []);

  const [year, setYear] = useState(initialToday.jy);
  const [month, setMonth] = useState(initialToday.jm);
  const [selectedDay, setSelectedDay] = useState(null);
  const [search, setSearch] = useState('');
  const [planId, setPlanId] = useState('');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = initialToday.jy - 5; y <= initialToday.jy + 5; y += 1) {
      years.push(y);
    }
    return years;
  }, [initialToday.jy]);

  const fetchSchedule = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
        sortOrder,
        page: String(page),
        pageSize: '15',
      });
      if (selectedDay !== null) params.set('day', String(selectedDay));
      if (search.trim()) params.set('search', search.trim());
      if (planId) params.set('planId', planId);

      const res = await fetch(`/api/sales/schedule?${params.toString()}`, { signal });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در دریافت اطلاعات زمان‌بندی اشتراک‌ها');
      }
      if (!signal?.aborted) setData(json.data);
    } catch (err) {
      if (!signal?.aborted) setError(err.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [year, month, selectedDay, search, planId, sortOrder, page]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSchedule(controller.signal);
    return () => controller.abort();
  }, [fetchSchedule]);

  const handleMonthChange = (nextMonth) => {
    setMonth(nextMonth);
    setSelectedDay(null);
    setPage(1);
  };

  const handleYearChange = (nextYear) => {
    setYear(nextYear);
    setSelectedDay(null);
    setPage(1);
  };

  const handleJumpToCurrentMonth = () => {
    const current = getTehranTodayJalaali();
    setYear(current.jy);
    setMonth(current.jm);
    setSelectedDay(null);
    setPage(1);
  };

  return (
    <AdminLayout title="زمان‌بندی اشتراک‌ها">
      <div className="space-y-6">
        {/* Month / Year Selector */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-bold text-gray-900">
                زمان‌بندی و پیگیری انقضای اشتراک‌ها
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                انتخاب ماه و سال شمسی برای مشاهده اشتراک‌های فعال منقضی‌شونده و برنامه‌ریزی تمدید
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="schedule-month" className="text-xs font-medium text-gray-600">
                  ماه:
                </label>
                <select
                  id="schedule-month"
                  value={month}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-gray-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#4361ef]"
                >
                  {JALALI_MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="schedule-year" className="text-xs font-medium text-gray-600">
                  سال:
                </label>
                <select
                  id="schedule-year"
                  value={year}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-gray-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#4361ef]"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {toPersianDigits(y)}
                    </option>
                  ))}
                </select>
              </div>

              <Button variant="secondary" size="sm" onClick={handleJumpToCurrentMonth}>
                ماه جاری
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => fetchSchedule()}>
              تلاش مجدد
            </Button>
          </div>
        )}

        {loading && !data ? (
          <div className="py-20 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : data ? (
          <>
            <ScheduleSummaryCards summary={data.summary} />

            <JalaliMonthCalendar
              year={year}
              month={month}
              today={data.period?.today || initialToday}
              dayCounts={data.dayCounts || {}}
              selectedDay={selectedDay}
              onSelectDay={(day) => {
                setSelectedDay(day);
                setPage(1);
              }}
            />

            <ExpiringSubscriptionsTable
              items={data.items || []}
              plans={data.plans || []}
              pagination={data.pagination}
              loading={loading}
              year={year}
              month={month}
              selectedDay={selectedDay}
              search={search}
              planId={planId}
              sortOrder={sortOrder}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              onPlanChange={(val) => {
                setPlanId(val);
                setPage(1);
              }}
              onSortOrderChange={(val) => {
                setSortOrder(val);
                setPage(1);
              }}
              onPageChange={setPage}
              onClearDay={() => {
                setSelectedDay(null);
                setPage(1);
              }}
            />
          </>
        ) : null}
      </div>
    </AdminLayout>
  );
}
