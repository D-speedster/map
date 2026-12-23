import { successResponse } from '@/lib/api-response';
import { parseRial } from '@/lib/tax-invoices';
import { audit, batchView, editDraft, finalizeBatch, handleTax, reopenBatch, TaxError } from '@/lib/tax-invoices-server';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  return handleTax('read', 'خطا در دریافت فاکتورهای ماه', async () => successResponse(await batchView(params.id)));
}

/** action: finalize | reopen */
export async function PATCH(request, { params }) {
  return handleTax('write', 'تغییر ثبت نشد.', async (user) => {
    const body = await request.json();
    if (body.action === 'finalize') {
      await finalizeBatch(params.id, parseRial(body.firstSerial), user);
    } else if (body.action === 'reopen') {
      await reopenBatch(params.id, user);
    } else throw new TaxError('درخواست معتبر نیست.');
    return successResponse(await batchView(params.id));
  });
}

export async function DELETE(request, { params }) {
  return handleTax('write', 'پیش‌نویس حذف نشد.', async (user) => {
    await editDraft(params.id, async (tx, { batch, rows }) => {
      await tx.taxInvoice.deleteMany({ where: { batchId: params.id } });
      await tx.taxInvoiceBatch.delete({ where: { id: params.id } });
      await audit(tx, user, 'tax_batch_deleted', params.id, { year: batch.year, month: batch.month, count: rows.length });
    });
    return successResponse({}, 'پیش‌نویس حذف شد.');
  });
}
