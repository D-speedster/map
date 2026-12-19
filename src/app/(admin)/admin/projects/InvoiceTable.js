'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatJalaliDate } from '@/lib/sales-utils';
import { Amount, InvoiceDetailsDialog, InvoiceStatus, PayInvoiceDialog, durationLabel, periodLabel } from './InvoiceDialogs';
import { invoiceTypes } from './invoices';

const link = 'text-xs font-medium text-brand-700 hover:underline';

/** جدول مشترک فاکتورها: در صفحه‌ی پروژه و در فهرست مرکزی. rows: [{ project, invoice }] */
export default function InvoiceTable({ rows, today, onNotice, showProject = false }) {
  const [open, setOpen] = useState(null); // { row, view: 'details' | 'pay' }
  const close = () => setOpen(null);
  const done = (text) => {
    close();
    onNotice(text);
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-right">
          <thead className="border-b border-slate-200 text-xs">
            <tr>
              {['شماره', ...(showProject ? ['پروژه'] : []), 'طرح', 'صدور', 'دوره', 'مبلغ', 'وضعیت', 'عملیات'].map((name) => (
                <th key={name} scope="col">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const { project, invoice: i } = row;
              return (
                <tr key={i.id}>
                  <td><bdi>{i.id}</bdi></td>
                  {showProject && (
                    <td>
                      <Link href={`/admin/projects/${project.code}#invoices`} className="block max-w-48 truncate font-medium text-brand-700 hover:underline">
                        {project.name}
                      </Link>
                      <span className="block max-w-48 truncate text-xs text-slate-600">{project.org || project.owner}</span>
                    </td>
                  )}
                  <td>
                    <span className="font-medium">{i.plan}</span>
                    <span className="block text-xs text-slate-600">{invoiceTypes[i.type]} · {durationLabel(i.days)}</span>
                  </td>
                  <td>{formatJalaliDate(i.issued)}</td>
                  <td>{periodLabel(i)}</td>
                  <td><Amount value={i.amount} /></td>
                  <td><InvoiceStatus status={i.status} /></td>
                  <td>
                    <span className="flex gap-4">
                      <button type="button" aria-label={`مشاهده فاکتور ${i.id}`} className={link} onClick={() => setOpen({ row, view: 'details' })}>
                        مشاهده
                      </button>
                      {i.status === 'pending' && (
                        <button type="button" aria-label={`پرداخت دستی فاکتور ${i.id}`} className={link} onClick={() => setOpen({ row, view: 'pay' })}>
                          پرداخت دستی
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open?.view === 'details' && (
        <InvoiceDetailsDialog {...open.row} onClose={close} onDone={done} onPay={() => setOpen({ ...open, view: 'pay' })} />
      )}
      {open?.view === 'pay' && <PayInvoiceDialog {...open.row} today={today} onClose={close} onDone={done} />}
    </>
  );
}
