'use client';

import Badge from '@/components/ui/Badge';
import {
  ACTIVITY_ACTION_META,
  formatJalaliDate,
  formatJalaliDateTime,
} from '@/lib/sales-utils';

export default function CustomerActivitySection({ activities = [] }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-base font-bold text-gray-900">تاریخچه فعالیت‌ها</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          ثبت خودکار تمام تغییرات حساب، اشتراک، پرداخت‌ها و یادداشت‌ها
        </p>
      </div>

      {activities.length === 0 ? (
        <div className="text-center py-6 bg-gray-50 rounded-xl border border-dashed border-gray-200">
          <p className="text-sm text-gray-500">فعالیتی ثبت نشده است.</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto pl-1">
          {activities.map((act) => {
            const meta =
              ACTIVITY_ACTION_META[act.action] || { label: act.action, variant: 'default' };
            const details = act.metadata || null;
            const hasDateChange =
              act.action === 'subscription_dates_updated' && details;

            return (
              <div key={act.id} className="border border-gray-200 rounded-xl p-3.5 space-y-2 bg-gray-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                  <span className="text-xs text-gray-500">
                    {formatJalaliDateTime(act.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-gray-800">{act.description}</p>

                {hasDateChange && (
                  <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-2.5 space-y-1 text-amber-900">
                    <div>
                      تاریخ شروع: {formatJalaliDate(details.previousStartDate) || 'ثبت‌نشده'} ←{' '}
                      <strong>{formatJalaliDate(details.newStartDate) || 'ثبت‌نشده'}</strong>
                    </div>
                    <div>
                      تاریخ پایان: {formatJalaliDate(details.previousEndDate) || 'ثبت‌نشده'} ←{' '}
                      <strong>{formatJalaliDate(details.newEndDate) || 'ثبت‌نشده'}</strong>
                    </div>
                  </div>
                )}

                <div className="text-xs text-gray-500">
                  کاربر انجام‌دهنده: {act.performedBy?.fullName || 'سیستم'}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
