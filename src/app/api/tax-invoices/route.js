import { successResponse } from '@/lib/api-response';
import { inMonth, monthLabel, parsePayments } from '@/lib/tax-invoices';
import { batchView, handleTax, listBatches, MAX_FILE_BYTES, readGatewayFile, saveUpload, TaxError } from '@/lib/tax-invoices-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleTax('read', 'خطا در دریافت ماه‌ها', async () => successResponse({ batches: await listBatches() }));
}

/** آپلود CSV پرداخت‌های یک ماه. multipart: file, year, month، gateway (گزارش زرین‌پال، اختیاری)، replace=true برای جایگزینی پیش‌نویس */
export async function POST(request) {
  return handleTax('write', 'فایل ثبت نشد.', async (user) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    const year = Number(form?.get('year'));
    const month = Number(form?.get('month'));
    if (!file || typeof file !== 'object') throw new TaxError('فایل CSV را انتخاب کنید.');
    if (file.size > MAX_FILE_BYTES) throw new TaxError('حجم فایل بیشتر از ۵ مگابایت است.');
    if (!Number.isInteger(year) || year < 1400 || year > 1500 || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new TaxError('ماه معتبر نیست.');
    }
    const { rows, errors } = parsePayments(await file.text());
    if (errors.length) throw new TaxError(errors.slice(0, 5).join(' '));
    // انتخاب ماه اشتباه نباید همه‌ی ردیف‌ها را در ماه دیگری ثبت کند
    if (!rows.some((row) => inMonth(row.paidAt, { year, month }))) {
      throw new TaxError(`هیچ پرداختی از این فایل در ${monthLabel({ year, month })} نیست. ماه را بررسی کنید.`);
    }
    const gateway = form.get('gateway');
    const gatewayRows = gateway ? await readGatewayFile(gateway) : null;
    const id = await saveUpload({ year, month, rows, gatewayRows, replace: form.get('replace') === 'true', user });
    return successResponse(await batchView(id), 'فایل ثبت شد.', 201);
  });
}
