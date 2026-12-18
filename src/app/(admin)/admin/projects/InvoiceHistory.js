'use client';

import { Amount } from './InvoiceDialogs';
import InvoiceTable from './InvoiceTable';
import { invoiceTotals } from './invoices';

const fa = (n) => Number(n).toLocaleString('fa-IR');

/** سابقه‌ی فاکتورهای یک پروژه، جدیدترین در بالا. */
export default function InvoiceHistory({ project, today, onNotice }) {
  const invoices = project.invoices || [];
  const totals = invoiceTotals(invoices);

  if (!invoices.length) {
    return <p className="py-6 text-center text-sm text-slate-500">هنوز فاکتوری برای این پروژه صادر نشده است.</p>;
  }

  return (
    <>
      <p className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
        <span>خالص پرداخت‌ها: <strong className="text-slate-900"><Amount value={totals.paid} /></strong></span>
        {totals.pendingCount > 0 && (
          <span>
            در انتظار پرداخت: <strong className="text-amber-800">{fa(totals.pendingCount)} فاکتور</strong>
            {!totals.unpriced && <> · <Amount value={totals.pending} /></>}
          </span>
        )}
      </p>
      <InvoiceTable rows={invoices.map((invoice) => ({ project, invoice }))} today={today} onNotice={onNotice} />
    </>
  );
}
