import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { serializeDiscount } from '@/lib/discounts';
import { auditDiscount, withCustomer } from '@/lib/discounts-server';

const missing = () => notFoundResponse('این کد پیدا نشد؛ شاید همکار دیگری حذفش کرده است.');

/** فقط فعال یا غیرفعال کردن */
export async function PATCH(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;
  try {
    const active = (await request.json().catch(() => null))?.active;
    if (typeof active !== 'boolean') return errorResponse('وضعیت کد معتبر نیست.');
    const updated = await prisma.$transaction(async (tx) => {
      const discount = await tx.discountCode.update({ where: { id: params.id }, data: { active }, include: withCustomer });
      await auditDiscount(tx, auth.adminUser, 'update', discount, { active });
      return discount;
    });
    return successResponse({ discount: serializeDiscount(updated) }, 'وضعیت کد تغییر کرد.');
  } catch (err) {
    if (err?.code === 'P2025') return missing();
    return serverErrorResponse('خطا در تغییر وضعیت کد', err);
  }
}

export async function DELETE(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;
  try {
    await prisma.$transaction(async (tx) => {
      const discount = await tx.discountCode.delete({ where: { id: params.id } });
      await auditDiscount(tx, auth.adminUser, 'delete', discount);
    });
    return successResponse({}, 'کد حذف شد.');
  } catch (err) {
    if (err?.code === 'P2025') return missing();
    return serverErrorResponse('خطا در حذف کد', err);
  }
}
