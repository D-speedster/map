'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import JalaliDateInput from './JalaliDateInput';

export default function CustomerFormModal({ customer, plans = [], onClose, onSaved }) {
  const isEdit = Boolean(customer);
  const [form, setForm] = useState(
    isEdit
      ? {
          name: customer.name || '',
          projectCode: customer.projectCode ?? '',
          description: customer.description || '',
        }
      : {
          name: '',
          projectCode: '',
          description: '',
          planId: '',
          startDate: '',
          endDate: '',
        }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('نام پروژه / مشتری الزامی است.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const url = isEdit ? `/api/sales/${customer.id}` : '/api/sales';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در ذخیره اطلاعات مشتری');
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
            {isEdit ? 'ویرایش اطلاعات پایه مشتری' : 'ثبت مشتری جدید'}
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
          <Input
            label="نام پروژه / مشتری"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            placeholder="نام شرکت یا مشتری"
          />

          <Input
            label="کد پروژه (اختیاری)"
            name="projectCode"
            type="number"
            value={form.projectCode}
            onChange={handleChange}
            placeholder="مثال: 1024"
          />

          {!isEdit && (
            <div className="border-t border-gray-100 pt-4 space-y-4">
              <p className="text-xs font-semibold text-gray-500">
                اطلاعات اشتراک اولیه (اختیاری)
              </p>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">پلن</label>
                <select
                  name="planId"
                  value={form.planId}
                  onChange={handleChange}
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                >
                  <option value="">بدون پلن (ثبت‌نشده)</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <JalaliDateInput
                  label="تاریخ شروع سرویس"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
                <JalaliDateInput
                  label="تاریخ پایان سرویس"
                  name="endDate"
                  value={form.endDate}
                  onChange={handleChange}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">توضیحات</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              placeholder="توضیحات یا یادداشت اولیه (اختیاری)"
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">
              {isEdit ? 'ذخیره تغییرات' : 'ثبت مشتری'}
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
