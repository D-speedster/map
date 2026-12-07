import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { serializePayment, serializePlan, serializeSubscription } from '@/lib/sales-utils';

export async function GET(request, { params }) {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;

  try {
    const { id } = params;
    const [customer, plans] = await Promise.all([
      prisma.customer.findUnique({
        where: { id },
        include: {
          subscriptions: {
            include: {
              plan: true,
              createdBy: { select: { id: true, fullName: true, username: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
          payments: {
            include: {
              createdBy: { select: { id: true, fullName: true, username: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
          notes: {
            include: {
              createdBy: { select: { id: true, fullName: true, username: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
          activities: {
            include: {
              performedBy: { select: { id: true, fullName: true, username: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      prisma.plan.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (!customer) {
      return notFoundResponse('مشتری مورد نظر یافت نشد.');
    }

    const serializedPayments = customer.payments.map(serializePayment);
    const totalPaid = serializedPayments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const totalPending = serializedPayments
      .filter((p) => p.status === 'pending')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    const activeSubscription =
      customer.subscriptions.find((s) => s.status === 'active') || null;

    return successResponse({
      customer: {
        id: customer.id,
        name: customer.name,
        projectCode: customer.projectCode,
        description: customer.description,
        source: customer.source,
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt,
      },
      activeSubscription: serializeSubscription(activeSubscription),
      subscriptions: customer.subscriptions.map(serializeSubscription),
      payments: serializedPayments,
      paymentSummary: {
        totalPaid,
        totalPending,
      },
      notes: customer.notes,
      activities: customer.activities,
      plans: plans.map(serializePlan),
    });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت اطلاعات مشتری', [], 500);
  }
}

export async function PUT(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const { id } = params;
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return notFoundResponse('مشتری مورد نظر یافت نشد.');
    }

    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return errorResponse('نام پروژه / مشتری الزامی است.', ['name is required'], 400);
    }

    let projectCode = null;
    if (body?.projectCode !== undefined && body?.projectCode !== null && String(body.projectCode).trim() !== '') {
      const num = Number(String(body.projectCode).trim());
      if (!Number.isInteger(num) || !Number.isSafeInteger(num)) {
        return errorResponse('کد پروژه باید یک عدد صحیح باشد.', ['invalid projectCode'], 400);
      }
      projectCode = num;
    }

    const description =
      typeof body?.description === 'string' && body.description.trim()
        ? body.description.trim()
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.update({
        where: { id },
        data: { name, projectCode, description },
      });

      await tx.customerActivity.create({
        data: {
          customerId: id,
          action: 'customer_updated',
          description: `اطلاعات پایه مشتری «${customer.name}» ویرایش شد.`,
          metadata: {
            previous: {
              name: existing.name,
              projectCode: existing.projectCode,
              description: existing.description,
            },
            next: {
              name: customer.name,
              projectCode: customer.projectCode,
              description: customer.description,
            },
          },
          performedById: auth.adminUser.id,
        },
      });

      return customer;
    });

    return successResponse({ customer: updated }, 'اطلاعات مشتری با موفقیت ویرایش شد.');
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش اطلاعات مشتری', [], 500);
  }
}
