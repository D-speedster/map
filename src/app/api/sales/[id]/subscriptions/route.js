import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { dailyQuota } from '@/lib/customer-projects';
import { getTehranGregorianDateString } from '@/lib/jalali';
import { computeDurationDays, parseNullableDate, serializeSubscription } from '@/lib/sales-utils';

/**
 * ثبت اشتراک جدید، تمدید یا تغییر پلن
 * قانون: در هر لحظه فقط یک اشتراک فعال مجاز است؛ اشتراک قبلی به superseded تغییر وضعیت می‌دهد.
 */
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
    const actionType = body?.actionType === 'renewal'
      ? 'subscription_renewed'
      : body?.actionType === 'plan_change'
      ? 'plan_changed'
      : 'subscription_created';

    const planId =
      typeof body?.planId === 'string' && body.planId.trim() ? body.planId.trim() : null;
    const startDate = parseNullableDate(body?.startDate);
    const endDate = parseNullableDate(body?.endDate);

    if (startDate === undefined || endDate === undefined) {
      return errorResponse('فرمت تاریخ شروع یا پایان معتبر نیست.', ['invalid date'], 400);
    }
    if (startDate && endDate && endDate < startDate) {
      return errorResponse('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', ['invalid date range'], 400);
    }

    let plan = null;
    if (planId) {
      plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan) {
        return errorResponse('پلن انتخاب‌شده یافت نشد.', ['plan not found'], 404);
      }
    }

    const notes =
      typeof body?.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;
    const durationDays = computeDurationDays(startDate, endDate);

    const createdSubscription = await prisma.$transaction(async (tx) => {
      const previousActive = await tx.subscription.findFirst({
        where: { customerId, status: 'active' },
        include: { plan: true },
      });

      if (body?.expectedSubscriptionId !== undefined) {
        if (!previousActive || previousActive.id !== body.expectedSubscriptionId || customer.isArchived) {
          return { conflict: 'اشتراک تغییر کرده است. صفحه را دوباره بارگذاری کنید.' };
        }
        const today = getTehranGregorianDateString();
        const renewal = actionType === 'subscription_renewed';
        const currentQuota = dailyQuota(previousActive.plan);
        if (!plan?.isActive || (renewal ? plan.id !== previousActive.planId :
          actionType !== 'plan_changed' || !currentQuota || !(dailyQuota(plan) > currentQuota))) {
          return { conflict: 'پلن انتخابی برای این عملیات معتبر نیست.' };
        }
        if (!startDate || !endDate || getTehranGregorianDateString(startDate) !== today ||
          (previousActive.startDate && getTehranGregorianDateString(previousActive.startDate) > today)) {
          return { conflict: 'تغییر طرح فقط برای اشتراک شروع‌شده و از امروز ممکن است.' };
        }
        if (previousActive.endDate && (endDate < previousActive.endDate ||
          (renewal && getTehranGregorianDateString(endDate) <= getTehranGregorianDateString(previousActive.endDate)))) {
          return { conflict: 'تاریخ پایان جدید را بعد از پایان اعتبار فعلی انتخاب کنید.' };
        }
      }

      if (previousActive) {
        await tx.subscription.update({
          where: { id: previousActive.id },
          data: { status: 'superseded' },
        });
      }

      const subscription = await tx.subscription.create({
        data: {
          customerId,
          planId: plan ? plan.id : null,
          status: 'active',
          startDate,
          endDate,
          durationDays,
          notes,
          createdById: auth.adminUser.id,
        },
        include: {
          plan: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      const actionDescription =
        actionType === 'subscription_renewed'
          ? `اشتراک مشتری با پلن «${plan?.name || 'نامشخص'}» تمدید شد.`
          : actionType === 'plan_changed'
          ? `پلن اشتراک از «${previousActive?.plan?.name || 'بدون پلن'}» به «${plan?.name || 'بدون پلن'}» تغییر یافت.`
          : `اشتراک جدید با پلن «${plan?.name || 'نامشخص'}» ثبت شد.`;

      await tx.customerActivity.create({
        data: {
          customerId,
          action: actionType,
          description: actionDescription,
          metadata: {
            previousSubscriptionId: previousActive?.id || null,
            previousPlanName: previousActive?.plan?.name || null,
            newSubscriptionId: subscription.id,
            newPlanName: plan?.name || null,
            startDate,
            endDate,
          },
          performedById: auth.adminUser.id,
        },
      });

      return subscription;
    });

    if (createdSubscription.conflict) return errorResponse(createdSubscription.conflict, [], 409);
    return successResponse(
      { subscription: serializeSubscription(createdSubscription) },
      'اشتراک با موفقیت ثبت شد.',
      201
    );
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ثبت اشتراک', [], 500);
  }
}
