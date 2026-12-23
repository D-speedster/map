import { successResponse } from '@/lib/api-response';
import { parseRowInput } from '@/lib/tax-invoices';
import { audit, batchView, editDraft, handleTax, TaxError } from '@/lib/tax-invoices-server';

function findRow(rows, id) {
  const row = rows.find((item) => item.id === id);
  if (!row) throw new TaxError('این فاکتور پیدا نشد.', 404);
  return row;
}

/** { reviewed: true } هشدارها را تأیید می‌کند؛ در غیر این صورت بدنه، فرم کامل فاکتور است. */
export async function PATCH(request, { params }) {
  return handleTax('write', 'فاکتور ویرایش نشد.', async (user) => {
    const body = await request.json();
    const confirming = body?.reviewed === true;
    const { data, errors } = confirming ? { data: { reviewed: true }, errors: [] } : parseRowInput(body);
    if (errors.length) throw new TaxError(errors[0]);
    await editDraft(params.id, async (tx, { rows }) => {
      const row = findRow(rows, params.rowId);
      if (!confirming) {
        data.reviewed = false;
        // نوع خریدار جای ردیف آنلاین را در شیت تعیین می‌کند
        if (row.section !== 'manual') data.section = data.kind;
        // فاکتور آنلاین همیشه در تطبیق زرین‌پال می‌ماند
        if (row.sourceInvoiceId) data.collectedVia = row.collectedVia;
      }
      await tx.taxInvoice.update({ where: { id: row.id }, data });
      // کد ملی و نام در سابقه نوشته نمی‌شود؛ فقط نام فیلدهای عوض‌شده
      await audit(tx, user, confirming ? 'tax_invoice_reviewed' : 'tax_invoice_updated', params.id, {
        invoiceId: row.id, fields: Object.keys(data).filter((key) => data[key] !== row[key]),
      });
    });
    return successResponse(await batchView(params.id), 'فاکتور ثبت شد.');
  });
}

export async function DELETE(request, { params }) {
  return handleTax('write', 'فاکتور حذف نشد.', async (user) => {
    await editDraft(params.id, async (tx, { rows }) => {
      const row = findRow(rows, params.rowId);
      await tx.taxInvoice.delete({ where: { id: row.id } });
      await audit(tx, user, 'tax_invoice_deleted', params.id, { sourceInvoiceId: row.sourceInvoiceId, projectCode: row.projectCode });
    });
    return successResponse(await batchView(params.id), 'فاکتور حذف شد.');
  });
}
