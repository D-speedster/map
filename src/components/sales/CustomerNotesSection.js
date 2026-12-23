'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { formatJalaliDateTime } from '@/lib/sales-utils';

export default function CustomerNotesSection({ customerId, notes = [], onUpdated }) {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) {
      setError('متن یادداشت نمی‌تواند خالی باشد.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/sales/${customerId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.message || 'خطا در ثبت یادداشت');
      }
      setContent('');
      onUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">یادداشت‌ها و پیگیری‌ها</h2>
        <p className="text-xs text-slate-500 mt-0.5">ثبت گزارش تماس‌ها، پیگیری‌ها و نکات مشتری</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (error) setError('');
          }}
          rows={3}
          placeholder="متن یادداشت یا پیگیری جدید را بنویسید..."
          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-plum-400 resize-y"
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div>
          <Button type="submit" size="sm" loading={loading}>
            ثبت یادداشت
          </Button>
        </div>
      </form>

      {notes.length === 0 ? (
        <div className="text-center py-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          <p className="text-sm text-slate-500">هنوز یادداشتی ثبت نشده است.</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto pl-1">
          {notes.map((note) => (
            <div key={note.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
              <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {note.content}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1 border-t border-slate-200/70">
                <span>ثبت‌کننده: {note.createdBy?.fullName || 'سیستم'}</span>
                <span>{formatJalaliDateTime(note.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
