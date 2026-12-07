import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { parseNullableDate, PAYMENT_STATUS_META, serializePayment } from '@/lib/sales-utils';

export async function POST(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const { id: customerId } = params;
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      return notFoundResponse('مشتری مورد نظر یافت نشد.');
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

    const status = typeof body?.status === 'string' ? body.status.trim() : 'pending';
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
    const subscriptionId =
      typeof body?.subscriptionId === 'string' && body.subscriptionId.trim()
        ? body.subscriptionId.trim()
        : null;

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          customerId,
          subscriptionId,
          amount,
          paymentDate,
          method,
          status,
          invoiceNumber,
          description,
          createdById: auth.adminUser.id,
        },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.customerActivity.create({
        data: {
          customerId,
          action: 'payment_created',
          description: `پرداخت به مبلغ ${new Intl.NumberFormat('fa-IR').format(amount)} تومان (${PAYMENT_STATUS_META[status].label}) ثبت شد.`,
          metadata: {
            paymentId: created.id,
            amount,
            status,
            method,
            invoiceNumber,
          },
          performedById: auth.adminUser.id,
        },
      });

      return created;
    });

    return successResponse(
      { payment: serializePayment(payment) },
      'پرداخت با موفقیت ثبت شد.',
      201
    );
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ثبت پرداخت', [], 500);
  }
}
