'use client';

import { useState } from 'react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import FilePicker from '@/components/ui/FilePicker';
import { toPersianDigits } from '@/lib/jalali';
import { formatJalaliDateTime } from '@/lib/sales-utils';
import {
  batchTotals, computeRow, monthLabel, needsReview, netOfVat, ONLINE, parseRial, rowIssues, SECTIONS, toSheet, toXlsx,
} from '@/lib/tax-invoices';
import { XLSX_MIME } from '@/lib/xlsx-write';
import { finalizeBlockers, reconcile } from '@/lib/tax-gateway';
import RowDialog from './RowDialog';
import { api, Dialog, fa, field, useAction } from './shared';

const filters = {
  all: ['همه', () => true],
  review: ['نیاز به بررسی', needsReview],
  manual: ['دستی', (row) => row.section === 'manual'],
  legal: ['حقوقی', (row) => row.section === 'legal'],
  natural: ['حقیقی', (row) => row.section === 'natural'],
  discount: ['تخفیف‌دار', (row) => row.discount > 0],
};

export default function MonthView({ view, writable, onChange, onRemoved }) {
  const { batch, rows } = view;
  const draft = batch.status === 'draft';
  const editable = draft && writable;
  const totals = batchTotals(rows, batch.vatPercent);
  const reviewCount = rows.filter((row) => needsReview(row, batch)).length;
  const [filter, setFilter] = useState(draft && reviewCount ? 'review' : 'all');
  const [dialog, setDialog] = useState(null);
  const { run, busy, error } = useAction();
  // وقتی آخرین مورد بررسی شد، جدول خالی نمی‌ماند
  const active = filter === 'review' && !reviewCount ? 'all' : filter;
  const shown = rows.map((row, index) => ({ row, index })).filter(({ row }) => filters[active][1](row, batch));
  const url = `/api/tax-invoices/${batch.id}`;

  return (
    <>
      <section className="rounded-2xl bg-white p-5">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-5">
          {[
            ['تعداد فاکتور', totals.count, ''], ['تخفیف', totals.discount, 'ریال'], ['بدون ارزش افزوده', totals.amount, 'ریال'],
            ['ارزش افزوده', totals.vat, 'ریال'], ['با ارزش افزوده', totals.total, 'ریال'],
          ].map(([label, value, unit]) => (
            <div key={label}>
              <dt className="text-xs text-slate-600">{label}</dt>
              <dd className="mt-1 font-semibold text-slate-900">{fa(value)} {unit && <span className="text-xs font-normal text-slate-600">{unit}</span>}</dd>
            </div>
          ))}
        </dl>
      </section>

      {draft
        ? <Closing view={view} writable={writable} onChange={onChange} onOpen={setDialog} />
        : <Finished view={view} writable={writable} onChange={onChange} />}

      <section className="overflow-hidden rounded-2xl bg-white">
        <div className="flex flex-wrap items-center justify-between gap-x-5 border-b border-slate-100 px-5">
          <div className="flex gap-5 overflow-x-auto whitespace-nowrap text-sm font-semibold [scrollbar-width:none]">
            {Object.entries(filters).map(([key, [label, match]]) => {
              const count = rows.filter((row) => match(row, batch)).length;
              if (key === 'review' && (!draft || !count)) return null;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active === key}
                  onClick={() => setFilter(key)}
                  className={`border-b-2 py-4 ${active === key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-600'}`}
                >
                  {label} ({fa(count)})
                </button>
              );
            })}
          </div>
          {editable && <Button variant="secondary" size="sm" className="my-2.5" onClick={() => setDialog({})}>+ فاکتور دستی</Button>}
        </div>
        {error && <div className="p-4">{error}</div>}
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-right">
            <thead className="bg-slate-50 text-xs">
              <tr>
                <th scope="col">{draft ? 'ردیف' : 'سریال'}</th>
                <th scope="col">خریدار</th>
                <th scope="col">پلن و مدت</th>
                <th scope="col">مبلغ واحد</th>
                <th scope="col">تخفیف</th>
                <th scope="col">ارزش افزوده</th>
                <th scope="col">مبلغ کل</th>
                {editable && <th scope="col"><span className="sr-only">عملیات</span></th>}
              </tr>
            </thead>
            <tbody>
              {shown.map(({ row, index }) => {
                const { vat, total } = computeRow(row, batch.vatPercent);
                const { errors, warnings } = rowIssues(row, batch);
                return (
                  <tr key={row.id} className="border-t border-slate-100 align-top">
                    <td>{toPersianDigits(draft ? index + 1 : row.serial)}</td>
                    <td className="max-w-[19rem] whitespace-normal">
                      <span className="block break-words font-medium text-slate-900">
                        {row.kind === 'legal' ? row.buyerName || 'بدون نام' : <>کد پستی <bdi>{row.postalCode || 'ندارد'}</bdi></>}
                      </span>
                      <span className="block text-xs leading-6 text-slate-600">
                        {SECTIONS[row.section]}، <bdi dir="ltr">{row.nationalId || 'بدون شناسه'}</bdi>
                        {row.projectCode && <>، پروژه <bdi>{row.projectCode}</bdi></>}
                        {row.sourceInvoiceId && <>، فاکتور <bdi>{row.sourceInvoiceId}</bdi></>}
                      </span>
                      {draft && errors.map((text) => <span key={text} className="block text-xs leading-6 text-red-700">{text}</span>)}
                      {draft && !row.reviewed && warnings.map((text) => <span key={text} className="block text-xs leading-6 text-amber-800">{text}{row.kind === 'natural' && row.buyerName && text.includes('نام شرکت') ? `: ${row.buyerName}` : ''}</span>)}
                    </td>
                    <td>{row.planName || '؟'}<span className="block text-xs leading-6 text-slate-600">{fa(row.months)} ماه</span></td>
                    <td>{fa(row.unitPrice)}</td>
                    <td>{row.discount ? fa(row.discount) : '۰'}</td>
                    <td>{fa(vat)}</td>
                    <td className="font-semibold">{fa(total)}</td>
                    {editable && (
                      <td>
                        <div className="flex justify-end gap-1">
                          {!errors.length && warnings.length > 0 && !row.reviewed && (
                            <Button variant="success-subtle" size="sm" disabled={busy}
                              onClick={() => run(async () => onChange(await api(`${url}/rows/${row.id}`, { method: 'PATCH', json: { reviewed: true } }), 'فاکتور تأیید شد.'))}>
                              درست است
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setDialog({ row })}>ویرایش</Button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!shown.length && <p className="py-12 text-center text-sm text-slate-600">فاکتوری در این دسته نیست.</p>}
        </div>
      </section>

      {editable && <DeleteDraft batch={batch} count={rows.length} onRemoved={onRemoved} />}
      {dialog && (
        <RowDialog
          batch={batch}
          row={dialog.row}
          initial={dialog.initial}
          onClose={() => setDialog(null)}
          onDone={(next, text) => {
            setDialog(null);
            onChange(next, text);
          }}
        />
      )}
    </>
  );
}

/** یک گروه اختلاف با زرین‌پال */
function Mismatch({ title, items, children }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="font-semibold text-red-700">{title} ({fa(items.length)})</h3>
      <ul className="mt-1 max-h-52 divide-y divide-slate-100 overflow-y-auto">{items.map(children)}</ul>
    </div>
  );
}

function GatewayCheck({ view, writable, onChange, onOpen }) {
  const { batch, rows } = view;
  const { run, busy, error } = useAction();
  const result = batch.gatewayRows ? reconcile(batch, rows) : null;
  const line = 'flex flex-wrap items-center justify-between gap-x-3 py-1.5 leading-6';
  const name = (row) => (row.sourceInvoiceId ? <>فاکتور <bdi>{row.sourceInvoiceId}</bdi></> : row.buyerName || row.planName);
  const edit = (row) => writable && <Button variant="ghost" size="sm" onClick={() => onOpen({ row })}>ویرایش</Button>;

  return (
    <div className="min-w-0 space-y-3 text-sm">
      <h2 className="font-semibold text-slate-900">تطبیق با زرین‌پال</h2>
      {!result && <p className="leading-6 text-slate-600">گزارش تراکنش‌های همین ماه را از زرین‌پال بگیرید تا هر پرداخت با فاکتورش مقایسه شود.</p>}
      {result && (
        <p className={`leading-6 ${result.ok ? 'text-emerald-700' : 'text-slate-700'}`}>
          {fa(result.matched.length)} پرداخت با فاکتورش یکی است{result.ok && `، جمع ${fa(result.total / 10)} تومان`}.
        </p>
      )}
      {result && (
        <>
          <Mismatch title="پرداخت بدون فاکتور" items={result.withoutInvoice}>
            {(t) => (
              <li key={t.ref} className={line}>
                <span>{t.invoiceId ? <>فاکتور <bdi>{t.invoiceId}</bdi></> : <>تراکنش <bdi>{t.ref}</bdi></>}، {fa(t.amount)} ریال، {formatJalaliDateTime(t.at)}</span>
                {writable && <Button variant="ghost" size="sm" onClick={() => onOpen({ initial: { collectedVia: ONLINE, unitPrice: String(netOfVat(t.amount, batch.vatPercent)) } })}>افزودن فاکتور</Button>}
              </li>
            )}
          </Mismatch>
          <Mismatch title="فاکتور بدون پرداخت" items={result.withoutPayment}>
            {(row) => <li key={row.id} className={line}><span>{name(row)}، {fa(row.paidAmount ?? computeRow(row, batch.vatPercent).total)} ریال</span>{edit(row)}</li>}
          </Mismatch>
          <Mismatch title="مبلغ متفاوت" items={result.different}>
            {({ row, transaction }) => (
              <li key={row.id} className={line}><span>{name(row)}: فاکتور {fa(row.paidAmount ?? computeRow(row, batch.vatPercent).total)}، زرین‌پال {fa(transaction.amount)} ریال</span>{edit(row)}</li>
            )}
          </Mismatch>
          {result.refunded.length > 0 && (
            <p className="rounded-xl bg-amber-50 p-3 leading-6 text-amber-900">
              این فاکتورها در زرین‌پال استرداد دارند: {result.refunded.map(({ row }) => row.sourceInvoiceId || row.buyerName).join('، ')}. اگر نباید فاکتور شوند، حذفشان کنید.
            </p>
          )}
          {(result.withoutInvoice.length > 0 || result.withoutPayment.length > 0) && (
            <p className="text-xs leading-6 text-slate-600">معمولاً یعنی بازه‌ی دو فایل یکی نیست یا خروجی دیتابیس ناقص است. اول فایل را دوباره بگیرید.</p>
          )}
        </>
      )}
      {writable && (
        <FilePicker
          id="tax-gateway-replace"
          accept=".xlsx"
          disabled={busy}
          fileNames={[]}
          hint={result ? 'فایل تازه جایگزین گزارش قبلی می‌شود.' : 'فایل xlsx گزارش زرین‌پال'}
          onChange={(e) => {
            const input = e.target;
            const file = input.files?.[0];
            if (!file) return;
            run(async () => {
              const body = new FormData();
              body.set('gateway', file);
              // همان فایل را بشود دوباره انتخاب کرد
              input.value = '';
              onChange(await api(`/api/tax-invoices/${batch.id}/gateway`, { method: 'POST', body }), 'گزارش زرین‌پال خوانده شد.');
            });
          }}
        />
      )}
      {error}
    </div>
  );
}

/** تطبیق با زرین‌پال و نهایی‌کردن ماه پیش‌نویس */
function Closing({ view, writable, onChange, onOpen }) {
  const { batch, rows, lastSerial } = view;
  const [confirming, setConfirming] = useState(false);
  const [first, setFirst] = useState('');
  const finish = useAction();
  const url = `/api/tax-invoices/${batch.id}`;
  const blockers = finalizeBlockers(batch, rows);
  const start = lastSerial == null ? parseRial(first) : lastSerial + 1;

  return (
    <section className="grid gap-6 rounded-2xl bg-white p-5 lg:grid-cols-2">
      <GatewayCheck view={view} writable={writable} onChange={onChange} onOpen={onOpen} />

      <div className="space-y-3 border-slate-100 text-sm max-lg:border-t max-lg:pt-5 lg:border-r lg:pr-6">
        <h2 className="font-semibold text-slate-900">نهایی‌کردن ماه</h2>
        {blockers.length > 0
          ? <ul className="list-disc space-y-1 pr-5 leading-6 text-slate-700">{blockers.map((text) => <li key={text}>{text}</li>)}</ul>
          : <p className="leading-6 text-slate-600">همه‌ی فاکتورها آماده‌اند. با نهایی‌کردن، سریال‌ها پشت‌سرهم داده و ماه قفل می‌شود.</p>}
        {writable && <Button disabled={blockers.length > 0} onClick={() => setConfirming(true)}>نهایی‌کردن {monthLabel(batch)}</Button>}
      </div>

      {confirming && (
        <Dialog title="نهایی‌کردن ماه" onClose={() => setConfirming(false)}>
          <form
            className="space-y-4 leading-7"
            onSubmit={(e) => {
              e.preventDefault();
              finish.run(async () => {
                const next = await api(url, { method: 'PATCH', json: { action: 'finalize', firstSerial: start == null ? '' : String(start) } });
                setConfirming(false);
                onChange(next, 'ماه نهایی شد و سریال‌ها ثبت شدند.');
              });
            }}
          >
            {lastSerial == null && (
              <label className="block">
                اولین شماره‌ی سریال
                <input className={field} dir="ltr" inputMode="numeric" required value={first} onChange={(e) => setFirst(e.target.value)} />
                <span className="mt-1 block text-xs leading-6 text-slate-600">یکی بعد از آخرین سریالی که در شیت استفاده شده است. ماه‌های بعد خودکار ادامه پیدا می‌کنند.</span>
              </label>
            )}
            {start > 0 && <p className="rounded-xl bg-slate-50 p-3">{fa(rows.length)} فاکتور سریال <strong>{toPersianDigits(start)}</strong> تا <strong>{toPersianDigits(start + rows.length - 1)}</strong> می‌گیرند.</p>}
            {finish.error}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)}>انصراف</Button>
              <Button type="submit" loading={finish.busy} disabled={!start}>نهایی کن</Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}

/** خروجی ماه نهایی‌شده */
function Finished({ view, writable, onChange }) {
  const { batch, rows } = view;
  const [reopening, setReopening] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = useAction();
  const reopen = useAction();
  const serials = rows.map((row) => row.serial);
  const manualCount = rows.filter((row) => row.section === 'manual').length;
  const onlineCount = rows.length - manualCount;
  const [firstRow, setFirstRow] = useState(String(manualCount + 1));
  const start = parseRial(firstRow) || 1;

  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toXlsx(rows, batch, start)], { type: XLSX_MIME }));
    link.download = `tax-invoices-${batch.year}-${String(batch.month).padStart(2, '0')}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 text-sm">
      <div className="leading-7">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900"><Badge variant="success">نهایی</Badge> سریال {toPersianDigits(Math.min(...serials))} تا {toPersianDigits(Math.max(...serials))}</p>
        <p className="text-xs text-slate-600">{[formatJalaliDateTime(batch.finalizedAt), batch.finalizedBy].filter(Boolean).join('، ')}</p>
        <p className="text-xs text-slate-600 print:hidden">خروجی فقط {fa(onlineCount)} فاکتور آنلاین است، بدون سرستون؛ آن را زیر آخرین فاکتور دستی شیت بچسبانید.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <label className="flex items-center gap-2 text-xs text-slate-600">
          شروع ردیف از
          <input className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-center text-sm" dir="ltr" inputMode="numeric" value={firstRow} onChange={(e) => setFirstRow(e.target.value)} />
        </label>
        {writable && batch.canReopen && <Button variant="ghost" onClick={() => setReopening(true)}>باز کردن برای اصلاح</Button>}
        <Button variant="secondary" disabled={!onlineCount} onClick={download}>دانلود اکسل</Button>
        <Button
          loading={copy.busy}
          disabled={!onlineCount}
          onClick={() => copy.run(async () => {
            try {
              await navigator.clipboard.writeText(toSheet(rows, batch.vatPercent, start));
            } catch {
              throw new Error('مرورگر اجازه‌ی کپی نداد. از دانلود اکسل استفاده کنید.');
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
          })}
        >
          {copied ? 'کپی شد' : 'کپی برای گوگل شیت'}
        </Button>
      </div>
      {copy.error}
      {reopening && (
        <Dialog title="باز کردن ماه نهایی‌شده" onClose={() => setReopening(false)}>
          <div className="space-y-4 leading-7">
            <p>سریال‌های این ماه برداشته می‌شوند و بعد از اصلاح، دوباره باید نهایی‌اش کنید. اگر حسابدار این سریال‌ها را استفاده کرده، اول با او هماهنگ کنید.</p>
            {reopen.error}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReopening(false)}>انصراف</Button>
              <Button variant="danger" loading={reopen.busy} onClick={() => reopen.run(async () => {
                const next = await api(`/api/tax-invoices/${batch.id}`, { method: 'PATCH', json: { action: 'reopen' } });
                setReopening(false);
                onChange(next, 'ماه دوباره پیش‌نویس شد.');
              })}>باز کردن ماه</Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function DeleteDraft({ batch, count, onRemoved }) {
  const [asking, setAsking] = useState(false);
  const { run, busy, error } = useAction();
  return (
    <div className="flex justify-end print:hidden">
      <Button variant="danger-subtle" size="sm" onClick={() => setAsking(true)}>حذف پیش‌نویس این ماه</Button>
      {asking && (
        <Dialog title="حذف پیش‌نویس" onClose={() => setAsking(false)}>
          <div className="space-y-4 leading-7">
            <p>هر {fa(count)} فاکتور این پیش‌نویس، از جمله فاکتورهای دستی، برای همیشه حذف می‌شود.</p>
            {error}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAsking(false)}>انصراف</Button>
              <Button variant="danger" loading={busy} onClick={() => run(async () => {
                await api(`/api/tax-invoices/${batch.id}`, { method: 'DELETE' });
                setAsking(false);
                onRemoved('پیش‌نویس حذف شد.');
              })}>حذف پیش‌نویس</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
