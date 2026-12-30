'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/layout/AdminLayout';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import CustomerFormModal from '@/components/sales/CustomerFormModal';
import { formatJalaliDate } from '@/lib/sales-utils';
import { toPersianDigits } from '@/lib/jalali';
import { accountTypeLabel } from '@/lib/account-types';

const searchFields = {
  all: { label: 'همه موارد', placeholder: 'نام مشتری یا کد پروژه را جست‌وجو کنید' },
  name: { label: 'نام مشتری', placeholder: 'نام مشتری را وارد کنید' },
  projectCode: { label: 'کد پروژه', placeholder: 'کد پروژه را وارد کنید' },
};

export default function SalesPage({ searchParams }) {
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [searchBy, setSearchBy] = useState('all');
  const [userType, setUserType] = useState('');
  const [accountTypes, setAccountTypes] = useState([]);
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
      if (search.trim()) {
        params.set('search', search.trim());
        params.set('searchBy', searchBy);
      }
      if (expiry) params.set('expiry', expiry);
      if (userType === 'unknown') params.set('unknownType', '1');
      else if (userType) params.set('accountType', userType.slice(1));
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
        throw new Error(json.message || 'خطا در بارگذاری اطلاعات مشتریان');
      }

      setCustomers(json.data?.customers || []);
      setAccountTypes(json.data?.accountTypes || []);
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
  }, [search, searchBy, userType, planFilter, sortOrder, page, expiry]);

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
    <AdminLayout title="مشتریان">
      <div className="space-y-6">
        {/* Top Action & Filter Bar */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-600">{toPersianDigits(pagination.total)} مشتری</p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/sales/mapir-import"
                className="inline-flex items-center justify-center rounded-lg font-medium px-3 py-1.5 text-sm bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                ورود از Map.ir
              </Link>
              <Link
                href="/admin/sales/plans"
                className="inline-flex items-center justify-center rounded-lg font-medium px-3 py-1.5 text-sm bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                مدیریت پلن‌ها
              </Link>
              <Button size="sm" onClick={() => setCustomerModal('create')}>
                + ثبت مشتری جدید
              </Button>
            </div>
          </div>

          <div role="search" className="flex items-center rounded-xl border border-slate-300 bg-white focus-within:border-plum-400 focus-within:ring-2 focus-within:ring-plum-400">
            <select
              aria-label="جست‌وجو بر اساس"
              value={searchBy}
              onChange={(e) => {
                setSearchBy(e.target.value);
                setPage(1);
              }}
              className="w-28 sm:w-44 shrink-0 rounded-r-xl bg-slate-50 px-2 sm:px-4 py-3 text-sm text-slate-700 outline-none focus:bg-brand-50"
            >
              {Object.entries(searchFields).map(([key, field]) => (
                <option key={key} value={key} disabled={field.disabled}>{field.label}</option>
              ))}
            </select>
            <div className="flex flex-1 min-w-0 items-center gap-2 border-r border-slate-200 px-3">
              <svg aria-hidden="true" className="hidden sm:block shrink-0 h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="10.5" cy="10.5" r="7" />
                <path d="m16 16 5 5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                aria-label="جست‌وجوی مشتریان"
                inputMode={searchBy === 'projectCode' ? 'numeric' : 'search'}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={searchFields[searchBy].placeholder}
                className="min-w-0 flex-1 py-1 text-sm outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              aria-label="نوع مشتری"
              value={userType}
              onChange={(e) => { setUserType(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">همه مشتریان</option>
              {accountTypes.map(type => <option key={type} value={'=' + type}>{accountTypeLabel(type)}</option>)}
              <option value="unknown">نوع نامشخص</option>
            </select>

            <select
              aria-label="پلن"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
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
              aria-label="مرتب‌سازی"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
            >
              <option value="">جدیدترین</option>
              <option value="asc">نزدیک‌ترین انقضا</option>
              <option value="desc">دورترین انقضا</option>
            </select>

            <select aria-label="بازه انقضا" value={expiry} onChange={(e) => { setExpiry(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
              <option value="">همه تاریخ‌های انقضا</option>
              <option value="overdue">تاریخ پایان گذشته</option>
              <option value="week">انقضا در ۷ روز آینده</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 empty:hidden">
            {(searchBy !== 'all' || userType || search || planFilter || sortOrder || expiry) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchBy('all');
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
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner />
            </div>
          ) : customers.length === 0 ? (
            <div className="py-16 text-center space-y-3 px-4">
              <p className="text-sm font-medium text-slate-600">هیچ مشتری‌ای پیدا نشد.</p>
              <Button size="sm" onClick={() => setCustomerModal('create')}>
                ثبت اولین مشتری
              </Button>
            </div>
          ) : (
            <>
            {/* در موبایل هر مشتری یک کارت است تا عملیات بدون اسکرول افقی دیده شود */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {customers.map((customer) => {
                const endDate = formatJalaliDate(customer.endDate);
                return (
                  <li key={customer.id} className="space-y-3 p-4 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="min-w-0 break-words font-semibold leading-6 text-slate-900">{customer.name}
                        <span className="block text-xs font-normal text-slate-500">{accountTypeLabel(customer.accountType)}</span>
                      </h2>
                      <span className="shrink-0">
                        <Badge variant={customer.planName ? 'primary' : 'default'}>{customer.planName || 'بدون پلن'}</Badge>
                      </span>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                      <div>
                        <dt>کد پروژه</dt>
                        <dd className="mt-1 text-sm text-slate-800"><bdi>{customer.projectCode ?? 'ثبت‌نشده'}</bdi></dd>
                      </div>
                      <div>
                        <dt>پایان دوره</dt>
                        <dd className="mt-1 text-sm text-slate-800">{endDate || 'ثبت‌نشده'}</dd>
                      </div>
                    </dl>
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        href={`/admin/sales/${customer.id}`}
                        className="flex min-h-10 items-center justify-center rounded-lg bg-brand-100 text-sm font-medium text-brand-700"
                      >
                        مدیریت مشتری
                      </Link>
                      <Button variant="secondary" className="min-h-10" onClick={() => setCustomerModal(customer)}>
                        ویرایش
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="text-right px-4 py-3.5 font-semibold w-16">ردیف</th>
                    <th className="text-right px-4 py-3.5 font-semibold">نام پروژه</th>
                    <th className="text-right px-4 py-3.5 font-semibold">کد پروژه</th>
                    <th className="text-right px-4 py-3.5 font-semibold">پلن</th>
                    <th className="text-right px-4 py-3.5 font-semibold">
                      <button
                        type="button"
                        onClick={toggleEndDateSort}
                        className="-my-2 inline-flex items-center gap-1 py-2 hover:text-brand-700"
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
                <tbody className="divide-y divide-slate-100">
                  {customers.map((customer, index) => {
                    const rowNumber = (pagination.page - 1) * pagination.pageSize + index + 1;
                    const endDateJalali = formatJalaliDate(customer.endDate);

                    return (
                      <tr key={customer.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5 text-slate-500 font-medium">{toPersianDigits(rowNumber)}</td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">{customer.name}
                          <span className="block text-xs font-normal text-slate-500">{accountTypeLabel(customer.accountType)}</span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-700" dir="ltr">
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
                        <td className="px-4 py-3.5 text-slate-700">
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
                              className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-100 text-brand-700 hover:bg-brand-200 transition-colors"
                            >
                              مدیریت مشتری
                            </Link>
                            <Button
                              variant="ghost"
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
            </>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <span className="text-xs text-slate-500">
                صفحه {toPersianDigits(pagination.page)} از {toPersianDigits(pagination.totalPages)} (کل: {toPersianDigits(pagination.total)})
              </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin/sales/mapir" className="text-sm font-medium text-brand-700 px-3 py-2 rounded-lg bg-brand-50">
                کاربران آنلاین مپ
              </Link>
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
