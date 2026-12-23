'use client';

import Link from 'next/link';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { JALALI_MONTHS, toPersianDigits } from '@/lib/jalali';

function renderRemainingStatus(remainingDays) {
  if (remainingDays === null || remainingDays === undefined) {
    return <Badge variant="default">نامشخص</Badge>;
  }
  if (remainingDays === 0) {
    return <Badge variant="warning">امروز</Badge>;
  }
  if (remainingDays > 0) {
    return (
      <Badge variant={remainingDays <= 7 ? 'warning' : 'success'}>
        {toPersianDigits(remainingDays)} روز باقیمانده
      </Badge>
    );
  }
  return (
    <Badge variant="danger">
      منقضی‌شده ({toPersianDigits(Math.abs(remainingDays))} روز پیش)
    </Badge>
  );
}

export default function ExpiringSubscriptionsTable({
  items = [],
  plans = [],
  pagination,
  loading,
  year,
  month,
  selectedDay,
  search,
  planId,
  sortOrder,
  onSearchChange,
  onPlanChange,
  onSortOrderChange,
  onPageChange,
  onClearDay,
}) {
  const monthName = JALALI_MONTHS[month - 1] || '';

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
      {/* Header & Table Filters */}
      <div className="p-4 sm:p-5 border-b border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {selectedDay !== null
                ? `مشتریان منقضی‌شونده در ${toPersianDigits(selectedDay)} ${monthName} ${toPersianDigits(year)}`
                : `فهرست انقضاهای ${monthName} ${toPersianDigits(year)}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تعداد نتایج: {toPersianDigits(pagination?.total ?? 0)} اشتراک فعال
            </p>
          </div>

          {selectedDay !== null && (
            <Button size="sm" variant="secondary" onClick={onClearDay}>
              بازگشت به نمایش تمام ماه
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جست‌وجوی نام مشتری یا کد پروژه..."
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-plum-400"
          />

          <select
            value={planId}
            onChange={(e) => onPlanChange(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="">همه پلن‌ها</option>
            <option value="none">بدون پلن</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="asc">تاریخ انقضا (نزدیک‌ترین)</option>
            <option value="desc">تاریخ انقضا (دورترین)</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <LoadingSpinner />
        </div>
      ) : items.length === 0 ? (
        <div className="py-14 text-center space-y-3 px-4">
          <p className="text-sm font-medium text-slate-600">
            {selectedDay !== null
              ? `در تاریخ ${toPersianDigits(selectedDay)} ${monthName} ${toPersianDigits(year)} هیچ اشتراک فعالی منقضی نمی‌شود.`
              : `در ${monthName} ${toPersianDigits(year)} اشتراک فعالی با این فیلترها یافت نشد.`}
          </p>
          {selectedDay !== null && (
            <Button size="sm" variant="secondary" onClick={onClearDay}>
              نمایش تمام ماه
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-right px-4 py-3.5 font-semibold w-16">ردیف</th>
                <th className="text-right px-4 py-3.5 font-semibold">نام پروژه / مشتری</th>
                <th className="text-right px-4 py-3.5 font-semibold">کد پروژه</th>
                <th className="text-right px-4 py-3.5 font-semibold">پلن فعلی</th>
                <th className="text-right px-4 py-3.5 font-semibold">تاریخ انقضا</th>
                <th className="text-right px-4 py-3.5 font-semibold">تعداد روز باقیمانده</th>
                <th className="text-right px-4 py-3.5 font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const rowNumber =
                  ((pagination?.page || 1) - 1) * (pagination?.pageSize || 15) + idx + 1;

                return (
                  <tr key={item.subscriptionId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5 text-slate-500 font-medium">
                      {toPersianDigits(rowNumber)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {item.customerName}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-700" dir="ltr">
                      {item.projectCode !== null && item.projectCode !== undefined ? (
                        item.projectCode
                      ) : (
                        <Badge variant="default">ثبت‌نشده</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {item.planName ? (
                        <Badge variant="primary">{item.planName}</Badge>
                      ) : (
                        <Badge variant="default">ثبت‌نشده</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {item.endDateJalali || '—'}
                    </td>
                    <td className="px-4 py-3.5">{renderRemainingStatus(item.remainingDays)}</td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/sales/${item.customerId}`}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-brand-600 text-white hover:bg-brand-700 transition-colors"
                      >
                        مدیریت مشتری
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
          <span className="text-xs text-slate-500">
            صفحه {toPersianDigits(pagination.page)} از {toPersianDigits(pagination.totalPages)}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
            >
              قبلی
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(Math.min(pagination.totalPages, pagination.page + 1))}
            >
              بعدی
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
