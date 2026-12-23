import { successResponse } from '@/lib/api-response';
import { audit, batchView, editDraft, handleTax, readGatewayFile } from '@/lib/tax-invoices-server';

/** گزارش تراکنش‌های زرین‌پال (xlsx) برای یک ماه پیش‌نویس؛ گزارش قبلی جایگزین می‌شود. multipart: gateway */
export async function POST(request, { params }) {
  return handleTax('write', 'فایل زرین‌پال ثبت نشد.', async (user) => {
    const form = await request.formData().catch(() => null);
    const gatewayRows = await readGatewayFile(form?.get('gateway'));
    await editDraft(params.id, async (tx) => {
      await tx.taxInvoiceBatch.update({ where: { id: params.id }, data: { gatewayRows } });
      await audit(tx, user, 'tax_batch_gateway_uploaded', params.id, { count: gatewayRows.length });
    });
    return successResponse(await batchView(params.id), 'فایل زرین‌پال خوانده شد.');
  });
}
