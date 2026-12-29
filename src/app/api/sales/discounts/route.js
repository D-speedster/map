import { prisma } from '@/lib/prisma';
import { errorResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { prepareDiscount, serializeDiscount } from '@/lib/discounts';
import { auditDiscount, withCustomer } from '@/lib/discounts-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;
  try {
    const discounts = await prisma.discountCode.findMany({ orderBy: [{ createdAt: 'desc' }, { code: 'asc' }], include: withCustomer });
    return successResponse({ discounts: discounts.map(serializeDiscount) });
  } catch (err) {
    return serverErrorResponse('خطا در دریافت کدهای تخفیف', err);
  }
}

export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;
  try {
    const { data, error } = prepareDiscount(await request.json().catch(() => null));
    if (error) return errorResponse(error);
    if (data.customerId && !(await prisma.customer.count({ where: { id: data.customerId } }))) {
      return errorResponse('مشتری انتخاب‌شده پیدا نشد.', [], 404);
    }
    const created = await prisma.$transaction(async (tx) => {
      const discount = await tx.discountCode.create({ data, include: withCustomer });
      await auditDiscount(tx, auth.adminUser, 'create', discount);
      return discount;
    });
    return successResponse({ discount: serializeDiscount(created) }, 'کد ' + created.code + ' ذخیره شد.', 201);
  } catch (err) {
    if (err?.code === 'P2002') return errorResponse('این کد قبلاً ثبت شده است.', [], 409);
    return serverErrorResponse('خطا در ایجاد کد تخفیف', err);
  }
}
