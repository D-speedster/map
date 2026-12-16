'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import CustomerFormModal from '@/components/sales/CustomerFormModal';
import { formatJalaliDate } from '@/lib/sales-utils';

export default function SalesPage({ searchParams }) {
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [userType, setUserType] = useState('');
  const [planFilter, setPlanFilter] = useState(searchParams.planId === 'none' ? 'none' : '');
  const [expiry, setExpiry] = useState(['week', 'overdue'].includes(searchParams.expiry) ? searchParams.expiry : '');
  const [sortOrder, setSortOrder] = useState('');
  const [page, setPage] = useState(1);

  const [customerModal, setCustomerModal] = useState(null); // null | 'create' | customerObj

  const fetchSales = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (expiry) params.set('expiry', expiry);
      if (planFilter) params.set('planId', planFilter);
      if (sortOrder) {
        params.set('sortBy', 'endDate');
        params.set('sortOrder', sortOrder);
      }
      params.set('page', String(page));
      params.set('pageSize', '15');

      const res = await fetch(`/api/sales?${params.toString()}`, { signal });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در بارگذاری اطلاعات کاربران');
      }

      setCustomers(json.data?.customers || []);
      setPlans(json.data?.plans || []);
      setPagination(json.data?.pagination || { page: 1, pageSize: 15, total: 0, totalPages: 1 });
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setError(err.message);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [search, planFilter, sortOrder, page, expiry]);

  useEffect(() => {
    const controller = new AbortController();
    fetchSales(controller.signal);
    return () => controller.abort();
  }, [fetchSales]);

  const toggleEndDateSort = () => {
    setPage(1);
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : prev === 'desc' ? '' : 'asc'));
  };

  return (
    <AdminLayout title="مدیریت کاربران">
      <div className="space-y-6">
        {/* Top Action & Filter Bar */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-gray-900">فهرست کاربران و اشتراک‌ها</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                مجموع کاربران ثبت‌شده: {pagination.total} حساب
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/sales/mapir-import"
                className="inline-flex items-center justify-center rounded-lg font-medium px-3 py-1.5 text-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                ورود از Map.ir
              </Link>
              <Link
                href="/admin/sales/plans"
                className="inline-flex items-center justify-center rounded-lg font-medium px-3 py-1.5 text-sm bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                مدیریت پلن‌ها
              </Link>
              <Button size="sm" onClick={() => setCustomerModal('create')}>
                + ثبت کاربر جدید
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو نام کاربر یا کد پروژه..."
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            />

            <select
              aria-label="نوع کاربر"
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            >
              <option value="">همه کاربران</option>
              <option value="legal">کاربران حقوقی</option>
              <option value="individual">کاربران حقیقی</option>
            </select>

            <select
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            >
              <option value="">همه پلن‌ها</option>
              <option value="none">بدون پلن فعال</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            >
              <option value="">مرتب‌سازی پیش‌فرض (جدیدترین)</option>
              <option value="asc">پایان دوره (نزدیک‌ترین انقضا)</option>
              <option value="desc">پایان دوره (دورترین انقضا)</option>
            </select>

            <select aria-label="بازه انقضا" value={expiry} onChange={(e) => { setExpiry(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white">
              <option value="">همه تاریخ‌های انقضا</option>
              <option value="overdue">تاریخ پایان گذشته</option>
              <option value="week">انقضا در ۷ روز آینده</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 empty:hidden">
            {userType && (
              <p role="status" className="text-xs text-slate-500">
                فیلتر نوع کاربر فعلاً نمایشی است و فهرست را تغییر نمی‌دهد.
              </p>
            )}
            {(userType || search || planFilter || sortOrder || expiry) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setUserType('');
                  setExpiry('');
                  setSearch('');
                  setPlanFilter('');
                  setSortOrder('');
                  setPage(1);
                }}
              >
                پاک کردن فیلترها
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        {/* Main Table (Exact 6 columns) */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner />
            </div>
          ) : customers.length === 0 ? (
            <div className="py-16 text-center space-y-3 px-4">
              <p className="text-sm font-medium text-gray-600">هیچ کاربری یافت نشد.</p>
              <Button size="sm" onClick={() => setCustomerModal('create')}>
                ثبت اولین کاربر
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-600">
                    <th className="text-right px-4 py-3.5 font-semibold w-16">ردیف</th>
                    <th className="text-right px-4 py-3.5 font-semibold">نام پروژه</th>
                    <th className="text-right px-4 py-3.5 font-semibold">کد پروژه</th>
                    <th className="text-right px-4 py-3.5 font-semibold">پلن</th>
                    <th className="text-right px-4 py-3.5 font-semibold">
                      <button
                        type="button"
                        onClick={toggleEndDateSort}
                        className="inline-flex items-center gap-1 hover:text-[#1e3a5f]"
                      >
                        پایان دوره
                        <span className="text-xs">
                          {sortOrder === 'asc' ? '▲' : sortOrder === 'desc' ? '▼' : '↕'}
                        </span>
                      </button>
                    </th>
                    <th className="text-right px-4 py-3.5 font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {customers.map((customer, index) => {
                    const rowNumber = (pagination.page - 1) * pagination.pageSize + index + 1;
                    const endDateJalali = formatJalaliDate(customer.endDate);

                    return (
                      <tr key={customer.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="px-4 py-3.5 text-gray-500 font-medium">{rowNumber}</td>
                        <td className="px-4 py-3.5 font-semibold text-gray-900">{customer.name}</td>
                        <td className="px-4 py-3.5 font-mono text-gray-700" dir="ltr">
                          {customer.projectCode !== null && customer.projectCode !== undefined ? (
                            customer.projectCode
                          ) : (
                            <Badge variant="default">ثبت‌نشده</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {customer.planName ? (
                            <Badge variant="primary">{customer.planName}</Badge>
                          ) : (
                            <Badge variant="default">ثبت‌نشده</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-gray-700">
                          {endDateJalali ? (
                            endDateJalali
                          ) : (
                            <Badge variant="default">ثبت‌نشده</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/sales/${customer.id}`}
                              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1e3a5f] text-white hover:bg-[#152b47] transition-colors"
                            >
                              مدیریت کاربر
                            </Link>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setCustomerModal(customer)}
                            >
                              ویرایش
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gray-50/50">
              <span className="text-xs text-gray-500">
                صفحه {pagination.page} از {pagination.totalPages} (کل: {pagination.total})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  قبلی
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  بعدی
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {customerModal && (
        <CustomerFormModal
          customer={customerModal === 'create' ? null : customerModal}
          plans={plans}
          onClose={() => setCustomerModal(null)}
          onSaved={fetchSales}
        />
      )}

    </AdminLayout>
  );
}
