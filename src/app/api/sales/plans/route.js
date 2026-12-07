import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { serializePlan } from '@/lib/sales-utils';

export async function GET() {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;

  try {
    const plans = await prisma.plan.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    return successResponse({ plans: plans.map(serializePlan) });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت فهرست پلن‌ها', [], 500);
  }
}

export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return errorResponse('نام پلن الزامی است.', ['name is required'], 400);
    }

    const existing = await prisma.plan.findUnique({ where: { name } });
    if (existing) {
      return errorResponse('پلنی با این نام قبلاً ثبت شده است.', ['duplicate plan'], 409);
    }

    let durationDays = null;
    if (body?.durationDays !== undefined && body?.durationDays !== null && String(body.durationDays).trim() !== '') {
      const parsed = Number(body.durationDays);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        return errorResponse('مدت پلن باید عدد صحیح مثبت باشد.', ['invalid durationDays'], 400);
      }
      durationDays = parsed;
    }

    let price = null;
    if (body?.price !== undefined && body?.price !== null && String(body.price).trim() !== '') {
      const parsedPrice = Number(body.price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return errorResponse('مبلغ پلن معتبر نیست.', ['invalid price'], 400);
      }
      price = parsedPrice;
    }

    const plan = await prisma.plan.create({
      data: {
        name,
        description: typeof body?.description === 'string' && body.description.trim() ? body.description.trim() : null,
        durationDays,
        price,
        isActive: true,
      },
    });

    return successResponse({ plan: serializePlan(plan) }, 'پلن جدید با موفقیت ایجاد شد.', 201);
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ایجاد پلن', [], 500);
  }
}
