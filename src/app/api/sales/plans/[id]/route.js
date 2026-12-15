import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { serializePlan } from '@/lib/sales-utils';
import { parsePlanInput } from '@/lib/plan-admin';

export async function PATCH(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const plan = await prisma.plan.findUnique({ where: { id: params.id } });
    if (!plan) return errorResponse('پلن پیدا نشد.', [], 404);

    const body = await request.json();
    const { data, errors } = parsePlanInput(body, { partial: true });
    if (errors.length) return errorResponse(errors[0], errors, 400);
    if (Object.keys(data).length === 0) return errorResponse('تغییری ارسال نشده است.', [], 400);

    if (data.name && data.name !== plan.name) {
      const dup = await prisma.plan.findUnique({ where: { name: data.name } });
      if (dup) return errorResponse('پلنی با این نام قبلاً ثبت شده است.', ['duplicate plan'], 409);
    }

    const updated = await prisma.plan.update({ where: { id: plan.id }, data });
    return successResponse({ plan: serializePlan(updated) }, 'پلن به‌روزرسانی شد.');
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش پلن', [], 500);
  }
}
