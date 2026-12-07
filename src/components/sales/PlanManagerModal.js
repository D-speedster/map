'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/sales-utils';

export default function PlanManagerModal({ plans = [], onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', durationDays: '', price: '', description: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('نام پلن الزامی است.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/sales/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در ایجاد پلن');
      }
      setForm({ name: '', durationDays: '', price: '', description: '' });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">مدیریت پلن‌های فروش</h3>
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

        <form onSubmit={handleSubmit} className="bg-gray-50 rounded-xl p-4 space-y-3 border border-gray-200">
          <p className="text-xs font-semibold text-gray-700">افزودن پلن جدید</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="نام پلن"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
              placeholder="مثال: سازمانی"
            />
            <Input
              label="مدت پیش‌فرض (روز)"
              type="number"
              value={form.durationDays}
              onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))}
              placeholder="365"
            />
            <Input
              label="مبلغ پایه (تومان)"
              type="number"
              value={form.price}
              onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              placeholder="اختیاری"
            />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <Button type="submit" size="sm" loading={loading}>
            ثبت پلن
          </Button>
        </form>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500">پلن‌های ثبت‌شده ({plans.length})</p>
          {plans.length === 0 ? (
            <p className="text-xs text-gray-400 py-4 text-center">هنوز پلنی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
              {plans.map((p) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-sm bg-white">
                  <div>
                    <span className="font-semibold text-gray-800">{p.name}</span>
                    {p.durationDays && (
                      <span className="text-xs text-gray-500 mr-2">({p.durationDays} روز)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-600">{formatCurrency(p.price)}</span>
                    <Badge variant={p.isActive ? 'success' : 'default'}>
                      {p.isActive ? 'فعال' : 'غیرفعال'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
