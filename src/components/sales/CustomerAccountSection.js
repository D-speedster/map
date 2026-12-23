'use client';

import { useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import CustomerFormModal from './CustomerFormModal';
import { computeDurationDays, formatJalaliDate } from '@/lib/sales-utils';
import { toPersianDigits } from '@/lib/jalali';

export default function CustomerAccountSection({ customer, activeSubscription, onUpdated }) {
  const [editOpen, setEditOpen] = useState(false);

  const startDateJalali = formatJalaliDate(activeSubscription?.startDate);
  const endDateJalali = formatJalaliDate(activeSubscription?.endDate);
  const durationDays =
    activeSubscription?.durationDays ??
    computeDurationDays(activeSubscription?.startDate, activeSubscription?.endDate);

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">اطلاعات حساب مشتری</h2>
          <p className="text-xs text-slate-500 mt-0.5">مشخصات پایه و وضعیت دوره فعلی سرویس</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
          ویرایش اطلاعات حساب
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">نام پروژه / شرکت</span>
          <span className="text-sm font-semibold text-slate-900 mt-1 block">{customer.name}</span>
        </div>

        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">کد پروژه</span>
          <span className="text-sm font-mono font-semibold text-slate-900 mt-1 block" dir="ltr">
            {customer.projectCode !== null && customer.projectCode !== undefined
              ? customer.projectCode
              : 'ثبت‌نشده'}
          </span>
        </div>

        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">پلن فعلی</span>
          <div className="mt-1">
            {activeSubscription?.plan?.name ? (
              <Badge variant="primary">{activeSubscription.plan.name}</Badge>
            ) : (
              <Badge variant="default">ثبت‌نشده</Badge>
            )}
          </div>
        </div>

        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">تاریخ شروع سرویس</span>
          <span className="text-sm font-semibold text-slate-800 mt-1 block">
            {startDateJalali || 'ثبت‌نشده'}
          </span>
        </div>

        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">تاریخ پایان سرویس</span>
          <span className="text-sm font-semibold text-slate-800 mt-1 block">
            {endDateJalali || 'ثبت‌نشده'}
          </span>
        </div>

        <div className="bg-slate-50 rounded-xl p-3.5">
          <span className="text-xs text-slate-500 block">مدت اشتراک</span>
          <span className="text-sm font-semibold text-slate-800 mt-1 block">
            {durationDays !== null && durationDays !== undefined ? `${toPersianDigits(durationDays)} روز` : 'نامشخص'}
          </span>
        </div>
      </div>

      <div className="mt-4 bg-slate-50 rounded-xl p-3.5">
        <span className="text-xs text-slate-500 block">توضیحات مشتری</span>
        <p className="text-sm text-slate-700 mt-1 leading-relaxed whitespace-pre-wrap">
          {customer.description || 'توضیحاتی ثبت نشده است.'}
        </p>
      </div>

      {editOpen && (
        <CustomerFormModal
          customer={customer}
          onClose={() => setEditOpen(false)}
          onSaved={onUpdated}
        />
      )}
    </section>
  );
}
