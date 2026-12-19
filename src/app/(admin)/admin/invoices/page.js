'use client';

import { useEffect, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import { getTehranGregorianDateString } from '@/lib/jalali';
import { useProjects } from '../projects/data';
import { IssueInvoiceDialog } from '../projects/InvoiceDialogs';
import InvoiceTable from '../projects/InvoiceTable';
import { filterInvoices, invoiceStates } from '../projects/invoices';
import '../projects/projects.css';

const PAGE_SIZE = 10;
const fa = (n) => Number(n).toLocaleString('fa-IR');
// در انتظار پرداخت اول می‌آید، چون کار روزانه‌ی این صفحه پیگیری همان‌هاست
const tabs = ['pending', 'paid', 'expired', 'canceled'].map((key) => [key, invoiceStates[key][0]]).concat([['', 'همه']]);

export default function InvoicesPage() {
  const [today, setToday] = useState(getTehranGregorianDateString);
  const projects = useProjects(today);
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [issuing, setIssuing] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    return () => clearInterval(timer);
  }, []);

  const found = filterInvoices(projects, { search });
  const inStatus = (key) => (key ? found.filter(({ invoice }) => invoice.status === key) : found);
  const rows = inStatus(status);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  return (
    <AdminLayout title="فاکتورها">
      <div className="projects-page space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs leading-6 text-slate-600">
            <span className="inline-block ml-2 rounded-md bg-brand-50 px-2 py-1 font-semibold text-brand-700">نسخه نمایشی</span>
            فاکتورها آزمایشی‌اند؛ هنوز چیزی در Map.ir یا پنل کاربر ثبت نمی‌شود.
          </p>
          <Button onClick={() => setIssuing(true)}>+ صدور فاکتور</Button>
        </div>

        <p role="status" aria-live="polite" className={notice ? 'rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800' : 'sr-only'}>
          {notice}
        </p>

        <section className="overflow-hidden rounded-2xl bg-white">
          <div className="flex gap-5 overflow-x-auto whitespace-nowrap border-b border-slate-100 px-5 text-sm font-semibold">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={status === key}
                onClick={() => {
                  setStatus(key);
                  setPage(1);
                }}
                className={`border-b-2 py-4 ${status === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600'}`}
              >
                {label} ({fa(inStatus(key).length)})
              </button>
            ))}
          </div>
          <div className="project-filters">
            <input
              type="search"
              aria-label="جست‌وجوی فاکتور"
              placeholder="شماره فاکتور، پروژه، کد، مشتری، ایمیل یا موبایل…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {rows.length > 0 && (
            <InvoiceTable showProject rows={rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} today={today} onNotice={setNotice} />
          )}
          {!rows.length && (
            <p className="py-12 text-center text-sm text-slate-600">{search ? 'فاکتوری با این مشخصات پیدا نشد.' : 'فاکتوری در این وضعیت نیست.'}</p>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-3 border-t p-4 text-xs">
              <Button variant="secondary" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>قبلی</Button>
              {fa(current)} از {fa(pages)}
              <Button variant="secondary" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>بعدی</Button>
            </div>
          )}
        </section>

        {issuing && (
          <IssueInvoiceDialog
            projects={projects}
            today={today}
            onClose={() => setIssuing(false)}
            onDone={(text) => {
              setIssuing(false);
              setNotice(text);
            }}
          />
        )}
      </div>
    </AdminLayout>
  );
}
