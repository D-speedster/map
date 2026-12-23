'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import FilePicker from '@/components/ui/FilePicker';
import { getTehranTodayJalaali, JALALI_MONTHS, toPersianDigits } from '@/lib/jalali';
import { api, Dialog, field, useAction } from './shared';

export default function UploadDialog({ batches, onClose, onDone }) {
  const today = getTehranTodayJalaali();
  // کار هر ماه روی پرداخت‌های ماه قبل انجام می‌شود
  const [year, setYear] = useState(today.jm === 1 ? today.jy - 1 : today.jy);
  const [month, setMonth] = useState(today.jm === 1 ? 12 : today.jm - 1);
  const [file, setFile] = useState(null);
  const [gateway, setGateway] = useState(null);
  const [replace, setReplace] = useState(false);
  const { run, busy, error } = useAction();
  const existing = batches.find((batch) => batch.year === year && batch.month === month);
  const final = existing?.status === 'final';

  function submit(e) {
    e.preventDefault();
    run(async () => {
      const body = new FormData();
      body.set('file', file);
      if (gateway) body.set('gateway', gateway);
      body.set('year', year);
      body.set('month', month);
      body.set('replace', String(replace));
      onDone(await api('/api/tax-invoices', { method: 'POST', body }));
    });
  }

  return (
    <Dialog title="فایل‌های ماه" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <label>
            ماه
            <select className={field} value={month} onChange={(e) => { setMonth(Number(e.target.value)); setReplace(false); }}>
              {JALALI_MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
            </select>
          </label>
          <label>
            سال
            <select className={field} value={year} onChange={(e) => { setYear(Number(e.target.value)); setReplace(false); }}>
              {[today.jy, today.jy - 1, today.jy - 2].map((y) => <option key={y} value={y}>{toPersianDigits(y)}</option>)}
            </select>
          </label>
        </div>
        <label htmlFor="tax-file" className="block">خروجی CSV دیتابیس</label>
        <FilePicker
          id="tax-file"
          accept=".csv,text/csv"
          fileNames={file ? [file.name] : []}
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          hint="بدون تغییر؛ مبلغ‌ها خودکار از تومان به ریال تبدیل می‌شوند."
        />
        <label htmlFor="tax-gateway-file" className="block">گزارش تراکنش‌های زرین‌پال (xlsx)</label>
        <FilePicker
          id="tax-gateway-file"
          accept=".xlsx"
          fileNames={gateway ? [gateway.name] : []}
          onChange={(e) => setGateway(e.target.files?.[0] || null)}
          hint="برای تطبیق خودکار. بعداً هم می‌شود اضافه‌اش کرد."
        />
        {final && <p className="rounded-xl bg-amber-50 p-3 leading-6 text-amber-900">این ماه نهایی شده است و فایل جدید نمی‌پذیرد.</p>}
        {existing && !final && (
          <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 leading-6 text-amber-900">
            <input type="checkbox" className="mt-1.5" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            این ماه پیش‌نویس دارد. فاکتورهای آنلاین و ویرایش‌هایشان با این فایل جایگزین شوند؛ فاکتورهای دستی می‌مانند.
          </label>
        )}
        {error}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
          <Button type="submit" loading={busy} disabled={!file || final || Boolean(existing && !replace)}>خواندن فایل‌ها</Button>
        </div>
      </form>
    </Dialog>
  );
}
