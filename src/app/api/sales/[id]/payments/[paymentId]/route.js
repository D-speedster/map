import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import {
  parseNullableDate,
  PAYMENT_STATUS_META,
  serializeDecimal,
  serializePayment,
} from '@/lib/sales-utils';

export async function PUT(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const { id: customerId, paymentId } = params;
    const existing = await prisma.payment.findFirst({
      where: { id: paymentId, customerId },
    });
    if (!existing) {
      return notFoundResponse('پرداخت مورد نظر یافت نشد.');
    }

    const body = await request.json();
    const amount = Number(body?.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return errorResponse('مبلغ پرداخت باید عدد غیرمنفی معتبر باشد.', ['invalid amount'], 400);
    }

    const paymentDate = parseNullableDate(body?.paymentDate);
    if (paymentDate === undefined) {
      return errorResponse('فرمت تاریخ پرداخت معتبر نیست.', ['invalid paymentDate'], 400);
    }

    const method = typeof body?.method === 'string' && body.method.trim() ? body.method.trim() : '';
    if (!method) {
      return errorResponse('روش پرداخت الزامی است.', ['method required'], 400);
    }

    const status = typeof body?.status === 'string' ? body.status.trim() : existing.status;
    if (!Object.keys(PAYMENT_STATUS_META).includes(status)) {
      return errorResponse('وضعیت پرداخت معتبر نیست.', ['invalid status'], 400);
    }

    const invoiceNumber =
      typeof body?.invoiceNumber === 'string' && body.invoiceNumber.trim()
        ? body.invoiceNumber.trim()
        : null;
    const description =
      typeof body?.description === 'string' && body.description.trim()
        ? body.description.trim()
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: {
          amount,
          paymentDate,
          method,
          status,
          invoiceNumber,
          description,
        },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.customerActivity.create({
        data: {
          customerId,
          action: 'payment_updated',
          description: `اطلاعات پرداخت (${PAYMENT_STATUS_META[status].label}) ویرایش شد.`,
          metadata: {
            paymentId,
            previous: {
              amount: serializeDecimal(existing.amount),
              status: existing.status,
              method: existing.method,
            },
            next: {
              amount,
              status,
              method,
            },
          },
          performedById: auth.adminUser.id,
        },
      });

      return payment;
    });

    return successResponse(
      { payment: serializePayment(updated) },
      'اطلاعات پرداخت با موفقیت ویرایش شد.'
    );
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش پرداخت', [], 500);
  }
}
