'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { computeRow, KINDS, ONLINE, parseRial, PLAN_BY_MONTHLY_PRICE } from '@/lib/tax-invoices';
import { api, Dialog, fa, field, useAction } from './shared';

const empty = {
  kind: 'legal', buyerName: '', nationalId: '', postalCode: '', projectCode: '', planName: '',
  unitPrice: '', months: '1', discount: '0', collectedVia: 'قراردادی',
};

function Text({ label, name, form, set, ltr, hint, ...props }) {
  return (
    <label className="block">
      {label}
      <input className={field} dir={ltr ? 'ltr' : 'auto'} value={form[name]} onChange={(e) => set(name, e.target.value)} {...props} />
      {hint && <span className="mt-1 block min-h-4 text-xs text-slate-600">{hint}</span>}
    </label>
  );
}

/** row خالی یعنی فاکتور دستی جدید؛ initial مقدارهای اولیه‌ی آن است */
export default function RowDialog({ batch, row, initial, onClose, onDone }) {
  const [form, setForm] = useState(() => (row
    ? Object.fromEntries(Object.keys(empty).map((key) => [key, String(row[key] ?? '')]))
    : { ...empty, ...initial }));
  const [deleting, setDeleting] = useState(false);
  const { run, busy, error } = useAction();
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const online = Boolean(row?.sourceInvoiceId);
  const url = `/api/tax-invoices/${batch.id}/rows${row ? `/${row.id}` : ''}`;

  const numbers = { unitPrice: parseRial(form.unitPrice), months: parseRial(form.months), discount: parseRial(form.discount || 0) };
  const ready = Object.values(numbers).every((n) => n != null);
  const result = ready ? computeRow(numbers, batch.vatPercent) : null;
  const rial = (n) => (n == null ? '' : `${fa(n)} ریال`);

  return (
    <Dialog title={!row ? 'فاکتور دستی' : online ? `فاکتور ${row.sourceInvoiceId}` : 'ویرایش فاکتور دستی'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => onDone(await api(url, { method: row ? 'PATCH' : 'POST', json: form }), row ? 'فاکتور ویرایش شد.' : 'فاکتور دستی اضافه شد.'));
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            نوع خریدار
            <select className={field} value={form.kind} onChange={(e) => set('kind', e.target.value)}>
              {Object.entries(KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <Text label="نام شرکت" name="buyerName" form={form} set={set} required={form.kind === 'legal'} maxLength={200} />
          <Text label={form.kind === 'legal' ? 'شناسه‌ی ملی (۱۱ رقم)' : 'کد ملی (۱۰ رقم)'} name="nationalId" form={form} set={set} ltr inputMode="numeric" />
          <Text label="کد پستی" name="postalCode" form={form} set={set} ltr inputMode="numeric" />
          <Text label="کد پروژه" name="projectCode" form={form} set={set} ltr />
          <Text label="پلن یا شرح خدمت" name="planName" form={form} set={set} required maxLength={100} list="tax-plans" />
          <datalist id="tax-plans">{Object.values(PLAN_BY_MONTHLY_PRICE).map((name) => <option key={name} value={name} />)}</datalist>
          <Text label="مبلغ واحد، ماهانه (ریال)" name="unitPrice" form={form} set={set} ltr inputMode="numeric" required hint={rial(numbers.unitPrice)} />
          <Text label="مدت (ماه)" name="months" form={form} set={set} ltr inputMode="numeric" required />
          <Text label="تخفیف (ریال)" name="discount" form={form} set={set} ltr inputMode="numeric" hint={rial(numbers.discount)} />
          <Text label="وصول مبلغ" name="collectedVia" form={form} set={set} disabled={online} maxLength={60}
            hint={!online && form.collectedVia.trim() === ONLINE ? 'در تطبیق زرین‌پال حساب می‌شود.' : ''} />
        </div>
        {result && (
          <dl className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            {[['مبلغ', result.amount], ['ارزش افزوده', result.vat], ['مبلغ کل', result.total]].map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{fa(value)}</dd></div>
            ))}
            {row?.paidAmount != null && row.paidAmount !== result.total && (
              <p className="col-span-3 text-red-700">پرداختی این فاکتور {fa(row.paidAmount)} ریال است.</p>
            )}
          </dl>
        )}
        {error}
        {deleting ? (
          <div className="rounded-xl bg-red-50 p-3 leading-6 text-red-900">
            این فاکتور از ماه حذف شود؟ {online && 'جمع زرین‌پال هم بدون آن حساب می‌شود.'}
            <div className="mt-2 flex gap-2">
              <Button variant="danger" size="sm" loading={busy} onClick={() => run(async () => onDone(await api(url, { method: 'DELETE' }), 'فاکتور حذف شد.'))}>حذف فاکتور</Button>
              <Button variant="secondary" size="sm" onClick={() => setDeleting(false)}>نگه‌داشتن</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            {row && <Button variant="danger-subtle" className="ml-auto" onClick={() => setDeleting(true)}>حذف</Button>}
            <Button variant="secondary" onClick={onClose}>انصراف</Button>
            <Button type="submit" loading={busy}>{row ? 'ذخیره' : 'افزودن فاکتور'}</Button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
