'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { canAccess } from '@/lib/access';
import { monthLabel } from '@/lib/tax-invoices';
import { api, fa } from './shared';
import MonthView from './MonthView';
import UploadDialog from './UploadDialog';
import '../projects/projects.css';

export default function TaxInvoicesPage() {
  const { data: session, status } = useSession();
  return (
    <AdminLayout title="فاکتور مالیاتی">
      {status !== 'loading' && (canAccess(session?.user, 'tax')
        ? <TaxInvoices writable={canAccess(session?.user, 'tax', 'write')} />
        : <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-700">دسترسی این بخش برای حساب شما فعال نیست.</p>)}
    </AdminLayout>
  );
}

function TaxInvoices({ writable }) {
  const [batches, setBatches] = useState(null);
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);

  const open = useCallback(async (id) => {
    setError('');
    try {
      setView(await api(`/api/tax-invoices/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadBatches = useCallback(async () => {
    try {
      const { batches: list } = await api('/api/tax-invoices');
      setBatches(list);
      return list;
    } catch (err) {
      setError(err.message);
      setBatches([]);
      return [];
    }
  }, []);

  useEffect(() => {
    loadBatches().then((list) => list[0] && open(list[0].id));
  }, [loadBatches, open]);

  function changed(next, text) {
    setView(next);
    setNotice(text || '');
    loadBatches();
  }

  async function removed(text) {
    setView(null);
    setNotice(text);
    const list = await loadBatches();
    if (list[0]) open(list[0].id);
  }

  return (
    <div className="projects-page space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap gap-2" role="group" aria-label="ماه">
          {batches?.map((batch) => (
            <button
              key={batch.id}
              type="button"
              aria-pressed={view?.batch.id === batch.id}
              onClick={() => {
                setNotice('');
                open(batch.id);
              }}
              className={`rounded-xl border px-4 py-2 text-right text-sm ${view?.batch.id === batch.id ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
            >
              <span className="block font-semibold">{monthLabel(batch)}</span>
              <span className="block text-xs">{batch.status === 'final' ? 'نهایی' : 'پیش‌نویس'}، {fa(batch.totals.count)} فاکتور</span>
            </button>
          ))}
        </div>
        {writable && <Button onClick={() => setUploading(true)}>+ فایل ماه جدید</Button>}
      </div>

      <p role="status" aria-live="polite" className={notice ? 'rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800' : 'sr-only'}>{notice}</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {!batches && !error && <LoadingSpinner className="py-16" />}
      {batches?.length === 0 && !error && (
        <section className="rounded-2xl bg-white px-6 py-14 text-center text-sm leading-7 text-slate-700">
          <h2 className="mb-1 text-base font-semibold text-slate-900">هنوز ماهی ثبت نشده است</h2>
          فایل CSV پرداخت‌های ماه را بارگذاری کنید تا پلن، تخفیف و مالیات هر فاکتور محاسبه شود.
        </section>
      )}
      {view && <MonthView key={view.batch.id} view={view} writable={writable} onChange={changed} onRemoved={removed} />}

      {uploading && (
        <UploadDialog
          batches={batches || []}
          onClose={() => setUploading(false)}
          onDone={(next) => {
            setUploading(false);
            setError('');
            changed(next, `${fa(next.rows.filter((r) => r.sourceInvoiceId).length)} فاکتور از فایل خوانده شد.`);
          }}
        />
      )}
    </div>
  );
}
