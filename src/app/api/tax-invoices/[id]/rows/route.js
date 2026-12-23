import { successResponse } from '@/lib/api-response';
import { parseRowInput } from '@/lib/tax-invoices';
import { audit, batchView, editDraft, handleTax, TaxError } from '@/lib/tax-invoices-server';

/** افزودن فاکتور دستی یا قراردادی */
export async function POST(request, { params }) {
  return handleTax('write', 'فاکتور ثبت نشد.', async (user) => {
    const { data, errors } = parseRowInput(await request.json());
    if (errors.length) throw new TaxError(errors[0]);
    await editDraft(params.id, async (tx, { rows }) => {
      const position = Math.max(-1, ...rows.map((row) => row.position)) + 1;
      const row = await tx.taxInvoice.create({ data: { ...data, section: 'manual', position, batchId: params.id } });
      await audit(tx, user, 'tax_invoice_added', params.id, { invoiceId: row.id });
    });
    return successResponse(await batchView(params.id), 'فاکتور اضافه شد.', 201);
  });
}
