import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { serializePlan } from '@/lib/sales-utils';
import { parsePlanInput } from '@/lib/plan-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;

  try {
    const [plans, activeCounts] = await Promise.all([
      prisma.plan.findMany({
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        include: { _count: { select: { subscriptions: true } } },
      }),
      prisma.subscription.groupBy({ by: ['planId'], where: { status: 'active', planId: { not: null } }, _count: true }),
    ]);
    const activeByPlan = new Map(activeCounts.map((r) => [r.planId, r._count]));
    return successResponse({
      plans: plans.map(({ _count, ...p }) => ({
        ...serializePlan(p),
        subscriptionCount: _count.subscriptions,
        activeSubscriptionCount: activeByPlan.get(p.id) || 0,
      })),
    });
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
    const { data, errors } = parsePlanInput(body);
    if (errors.length) return errorResponse(errors[0], errors, 400);

    const existing = await prisma.plan.findUnique({ where: { name: data.name } });
    if (existing) {
      return errorResponse('پلنی با این نام قبلاً ثبت شده است.', ['duplicate plan'], 409);
    }

    const plan = await prisma.plan.create({ data: { ...data, isActive: true } });
    return successResponse({ plan: serializePlan(plan) }, 'پلن جدید با موفقیت ایجاد شد.', 201);
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ایجاد پلن', [], 500);
  }
}
