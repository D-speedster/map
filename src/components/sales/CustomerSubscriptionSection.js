'use client';

import { useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import JalaliDateInput from './JalaliDateInput';
import {
  formatJalaliDate,
  SUBSCRIPTION_STATUS_META,
  toDateInputValue,
} from '@/lib/sales-utils';
import { toPersianDigits } from '@/lib/jalali';

export function SubscriptionModal({
  customerId,
  projectToday,
  mode, // 'new' | 'renewal' | 'plan_change' | 'edit_dates'
  activeSubscription,
  plans,
  onClose,
  onSaved,
}) {
  const isEditMode = mode === 'edit_dates';
  const [form, setForm] = useState({
    planId: isEditMode
      ? activeSubscription?.planId || ''
      : mode === 'renewal' && plans.some((p) => p.id === activeSubscription?.planId)
      ? activeSubscription.planId
      : '',
    startDate: isEditMode ? toDateInputValue(activeSubscription?.startDate) : projectToday || '',
    endDate: isEditMode ? toDateInputValue(activeSubscription?.endDate) : '',
    notes: isEditMode ? activeSubscription?.notes || '' : '',
  });
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const needsConfirmation = !isEditMode && Boolean(activeSubscription);

  const titles = {
    new: 'ثبت اشتراک جدید',
    renewal: 'تمدید اشتراک',
    plan_change: projectToday ? 'ارتقای پلن پروژه' : 'تغییر پلن اشتراک',
    edit_dates: 'ویرایش دستی تاریخ و جزئیات اشتراک فعلی',
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (projectToday && (!form.planId || !form.endDate)) {
      setError('پلن و تاریخ پایان را انتخاب کنید.');
      return;
    }
    if (needsConfirmation && !confirmed) {
      setError('لطفاً جایگزین‌شدن اشتراک فعال فعلی را تأیید کنید.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const url = isEditMode
        ? `/api/sales/${customerId}/subscriptions/${activeSubscription.id}`
        : `/api/sales/${customerId}/subscriptions`;
      const method = isEditMode ? 'PATCH' : 'POST';
      const payload = isEditMode ? { ...form } : { ...form, actionType: mode };
      if (projectToday) payload.expectedSubscriptionId = activeSubscription.id;

      if (isEditMode) {
        for (const key of ['startDate', 'endDate']) {
          if (form[key] === toDateInputValue(activeSubscription[key])) {
            payload[key] = activeSubscription[key];
          }
        }
      }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در ذخیره اشتراک');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog title={titles[mode]} onClose={onClose} busy={loading}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {projectToday && <p className="text-sm leading-7 text-slate-600">
          اعتبار فعلی تا {formatJalaliDate(activeSubscription.endDate) || 'تاریخ نامشخص'} است.
          این تغییر از امروز در پروندهٔ مشتری ثبت می‌شود و به پنل مپ ارسال نمی‌شود.
        </p>}
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-slate-700">انتخاب پلن</label>
          <select
            name="planId"
            value={form.planId}
            onChange={handleChange}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-plum-400"
          >
            <option value="">{projectToday ? 'انتخاب پلن' : 'بدون پلن'}</option>
            {isEditMode && activeSubscription?.planId && !plans.some((p) => p.id === activeSubscription.planId) && (
              <option value={activeSubscription.planId}>{activeSubscription.plan?.name} (غیرفعال)</option>
            )}
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {projectToday ? <div className="text-sm">تاریخ شروع
            <p className="mt-2 text-slate-600">{formatJalaliDate(projectToday)}</p></div> : <JalaliDateInput
            label="تاریخ شروع"
            name="startDate"
            value={form.startDate}
            onChange={handleChange}
          />}
          <JalaliDateInput
            label="تاریخ پایان"
            name="endDate"
            value={form.endDate}
            onChange={handleChange}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-slate-700">توضیحات اشتراک</label>
          <textarea
            name="notes"
            value={form.notes}
            onChange={handleChange}
            rows={2}
            placeholder="توضیحات اختیاری..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-plum-400 resize-none"
          />
        </div>

        {needsConfirmation && (
          <label className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 rounded border-amber-400"
            />
            <span>
              تأیید می‌کنم که اشتراک فعال فعلی به وضعیت «جایگزین‌شده» منتقل شده و این اشتراک به عنوان تنها اشتراک فعال مشتری ثبت شود.
            </span>
          </label>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={loading} className="flex-1">
            ثبت و ذخیره
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading} className="flex-1">
            انصراف
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function CustomerSubscriptionSection({
  customerId,
  activeSubscription,
  subscriptions = [],
  plans = [],
  onUpdated,
}) {
  const [modalMode, setModalMode] = useState(null);

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">مدیریت اشتراک و تاریخچه دوره‌ها</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            در هر لحظه فقط یک اشتراک فعال مجاز است و سوابق قبلی حفظ می‌شوند.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setModalMode('new')}>
            + ثبت اشتراک جدید
          </Button>
          {activeSubscription && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setModalMode('renewal')}>
                ثبت تمدید
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setModalMode('plan_change')}>
                تغییر پلن
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setModalMode('edit_dates')}>
                ویرایش تاریخ اشتراک
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Subscriptions History Table */}
      {subscriptions.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          <p className="text-sm text-slate-500">هنوز اشتراکی برای این مشتری ثبت نشده است.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-right px-4 py-3 font-semibold">پلن</th>
                <th className="text-right px-4 py-3 font-semibold">وضعیت</th>
                <th className="text-right px-4 py-3 font-semibold">تاریخ شروع</th>
                <th className="text-right px-4 py-3 font-semibold">تاریخ پایان</th>
                <th className="text-right px-4 py-3 font-semibold">مدت</th>
                <th className="text-right px-4 py-3 font-semibold">ثبت‌کننده</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscriptions.map((sub) => {
                const statusMeta =
                  SUBSCRIPTION_STATUS_META[sub.status] || { label: sub.status, variant: 'default' };
                return (
                  <tr key={sub.id} className={sub.status === 'active' ? 'bg-brand-600/[0.02]' : ''}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {sub.plan?.name || 'بدون پلن'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatJalaliDate(sub.startDate) || 'ثبت‌نشده'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatJalaliDate(sub.endDate) || 'ثبت‌نشده'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {sub.durationDays !== null && sub.durationDays !== undefined
                        ? `${toPersianDigits(sub.durationDays)} روز`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {sub.createdBy?.fullName || 'سیستم'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalMode && (
        <SubscriptionModal
          customerId={customerId}
          mode={modalMode}
          activeSubscription={activeSubscription}
          plans={plans}
          onClose={() => setModalMode(null)}
          onSaved={onUpdated}
        />
      )}
    </section>
  );
}
