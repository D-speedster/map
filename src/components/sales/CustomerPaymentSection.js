'use client';

import { useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import JalaliDateInput from './JalaliDateInput';
import {
  formatCurrency,
  formatJalaliDate,
  PAYMENT_METHODS,
  PAYMENT_STATUS_META,
  toDateInputValue,
} from '@/lib/sales-utils';

function PaymentModal({ customerId, payment, onClose, onSaved }) {
  const isEdit = Boolean(payment);
  const [form, setForm] = useState(
    isEdit
      ? {
          amount: payment.amount ?? '',
          paymentDate: toDateInputValue(payment.paymentDate),
          method: payment.method || PAYMENT_METHODS[0],
          status: payment.status || 'pending',
          invoiceNumber: payment.invoiceNumber || '',
          description: payment.description || '',
        }
      : {
          amount: '',
          paymentDate: '',
          method: PAYMENT_METHODS[0],
          status: 'paid',
          invoiceNumber: '',
          description: '',
        }
  );
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isSensitiveStatus = form.status === 'cancelled' || form.status === 'refunded';

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.amount === '' || Number(form.amount) < 0) {
      setError('مبلغ پرداخت معتبر وارد کنید.');
      return;
    }
    if (isSensitiveStatus && !confirmSensitive) {
      setError('لطفاً تغییر وضعیت پرداخت به لغوشده/مستردشده را تأیید کنید.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const url = isEdit
        ? `/api/sales/${customerId}/payments/${payment.id}`
        : `/api/sales/${customerId}/payments`;
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          paymentDate: isEdit && form.paymentDate === toDateInputValue(payment.paymentDate)
            ? payment.paymentDate : form.paymentDate,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در ذخیره پرداخت');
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-gray-900">
            {isEdit ? 'ویرایش اطلاعات پرداخت' : 'ثبت پرداخت جدید'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="مبلغ (تومان)"
              name="amount"
              type="number"
              value={form.amount}
              onChange={handleChange}
              required
              placeholder="مثال: 15000000"
            />
            <JalaliDateInput
              label="تاریخ پرداخت"
              name="paymentDate"
              value={form.paymentDate}
              onChange={handleChange}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">روش پرداخت</label>
              <select
                name="method"
                value={form.method}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#4361ef]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">وضعیت پرداخت</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#4361ef]"
              >
                {Object.entries(PAYMENT_STATUS_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="شماره فاکتور یا رسید (اختیاری)"
            name="invoiceNumber"
            value={form.invoiceNumber}
            onChange={handleChange}
            placeholder="مثال: INV-1405-012"
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">توضیحات</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={2}
              placeholder="توضیحات پرداخت..."
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#4361ef] resize-none"
            />
          </div>

          {isSensitiveStatus && (
            <label className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmSensitive}
                onChange={(e) => setConfirmSensitive(e.target.checked)}
                className="mt-0.5 rounded border-red-400"
              />
              <span>
                تأیید می‌کنم که وضعیت این سند مالی به «{PAYMENT_STATUS_META[form.status].label}» ثبت شود.
              </span>
            </label>
          )}

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">
              {isEdit ? 'ذخیره تغییرات' : 'ثبت پرداخت'}
            </Button>
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
              انصراف
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CustomerPaymentSection({
  customerId,
  payments = [],
  paymentSummary = { totalPaid: 0, totalPending: 0 },
  onUpdated,
}) {
  const [modalPayment, setModalPayment] = useState(null); // null | 'create' | paymentObj

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-gray-900">تاریخچه پرداخت‌ها و وضعیت مالی</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            سوابق مالی به صورت مستقل از تغییرات اشتراک نگهداری می‌شوند.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalPayment('create')}>
          + ثبت پرداخت جدید
        </Button>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-green-50 border border-green-200/80 rounded-xl p-4">
          <span className="text-xs font-medium text-green-700 block">مجموع مبالغ پرداخت‌شده</span>
          <span className="text-lg font-bold text-green-900 mt-1 block">
            {formatCurrency(paymentSummary.totalPaid)}
          </span>
        </div>

        <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-4">
          <span className="text-xs font-medium text-amber-700 block">مجموع مبالغ در انتظار پرداخت</span>
          <span className="text-lg font-bold text-amber-900 mt-1 block">
            {formatCurrency(paymentSummary.totalPending)}
          </span>
        </div>
      </div>

      {/* Payments Table */}
      {payments.length === 0 ? (
        <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200">
          <p className="text-sm text-gray-500">هنوز پرداختی برای این مشتری ثبت نشده است.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-gray-200 rounded-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600">
                <th className="text-right px-4 py-3 font-semibold">مبلغ</th>
                <th className="text-right px-4 py-3 font-semibold">تاریخ پرداخت</th>
                <th className="text-right px-4 py-3 font-semibold">روش پرداخت</th>
                <th className="text-right px-4 py-3 font-semibold">وضعیت</th>
                <th className="text-right px-4 py-3 font-semibold">شماره فاکتور/رسید</th>
                <th className="text-right px-4 py-3 font-semibold">توضیحات</th>
                <th className="text-right px-4 py-3 font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {payments.map((p) => {
                const statusMeta =
                  PAYMENT_STATUS_META[p.status] || { label: p.status, variant: 'default' };
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {formatJalaliDate(p.paymentDate) || 'ثبت‌نشده'}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{p.method}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600" dir="ltr">
                      {p.invoiceNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 max-w-xs truncate">
                      {p.description || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setModalPayment(p)}
                      >
                        ویرایش
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalPayment && (
        <PaymentModal
          customerId={customerId}
          payment={modalPayment === 'create' ? null : modalPayment}
          onClose={() => setModalPayment(null)}
          onSaved={onUpdated}
        />
      )}
    </section>
  );
}
