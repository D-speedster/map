import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';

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
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    if (!content) {
      return errorResponse('متن یادداشت نمی‌تواند خالی باشد.', ['content required'], 400);
    }

    const note = await prisma.$transaction(async (tx) => {
      const created = await tx.customerNote.create({
        data: {
          customerId,
          content,
          createdById: auth.adminUser.id,
        },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.customerActivity.create({
        data: {
          customerId,
          action: 'note_added',
          description: 'یادداشت جدید برای مشتری ثبت شد.',
          metadata: { noteId: created.id },
          performedById: auth.adminUser.id,
        },
      });

      return created;
    });

    return successResponse({ note }, 'یادداشت با موفقیت ثبت شد.', 201);
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ثبت یادداشت', [], 500);
  }
}
