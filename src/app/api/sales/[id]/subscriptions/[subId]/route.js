import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { computeDurationDays, parseNullableDate, serializeSubscription } from '@/lib/sales-utils';

/**
 * ویرایش اشتراک موجود (تغییر دستی تاریخ شروع/پایان، تغییر پلن یا وضعیت)
 * تغییرات دستی تاریخ با مقادیر قبلی و جدید، زمان و کاربر انجام‌دهنده ثبت می‌شوند.
 */
export async function PATCH(request, { params }) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const { id: customerId, subId } = params;
    const existing = await prisma.subscription.findFirst({
      where: { id: subId, customerId },
      include: { plan: true },
    });

    if (!existing) {
      return notFoundResponse('اشتراک مورد نظر یافت نشد.');
    }

    const body = await request.json();
    const nextPlanId =
      body?.planId === undefined
        ? existing.planId
        : typeof body.planId === 'string' && body.planId.trim()
        ? body.planId.trim()
        : null;

    const nextStartDate =
      body?.startDate === undefined ? existing.startDate : parseNullableDate(body.startDate);
    const nextEndDate =
      body?.endDate === undefined ? existing.endDate : parseNullableDate(body.endDate);

    if (nextStartDate === undefined || nextEndDate === undefined) {
      return errorResponse('فرمت تاریخ شروع یا پایان معتبر نیست.', ['invalid date'], 400);
    }
    if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
      return errorResponse('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', ['invalid date range'], 400);
    }

    const allowedStatuses = ['active', 'expired', 'superseded', 'cancelled'];
    const nextStatus =
      typeof body?.status === 'string' && allowedStatuses.includes(body.status)
        ? body.status
        : existing.status;

    let nextPlan = existing.plan;
    if (nextPlanId !== existing.planId) {
      if (nextPlanId) {
        nextPlan = await prisma.plan.findUnique({ where: { id: nextPlanId } });
        if (!nextPlan) {
          return errorResponse('پلن انتخاب‌شده یافت نشد.', ['plan not found'], 404);
        }
      } else {
        nextPlan = null;
      }
    }

    const nextNotes =
      body?.notes === undefined
        ? existing.notes
        : typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim()
        : null;

    const nextDurationDays = computeDurationDays(nextStartDate, nextEndDate);

    const startChanged =
      (existing.startDate ? existing.startDate.toISOString() : null) !==
      (nextStartDate ? nextStartDate.toISOString() : null);
    const endChanged =
      (existing.endDate ? existing.endDate.toISOString() : null) !==
      (nextEndDate ? nextEndDate.toISOString() : null);
    const planChanged = existing.planId !== nextPlanId;

    const updatedSubscription = await prisma.$transaction(async (tx) => {
      if (nextStatus === 'active' && existing.status !== 'active') {
        await tx.subscription.updateMany({
          where: { customerId, status: 'active', id: { not: subId } },
          data: { status: 'superseded' },
        });
      }

      const updated = await tx.subscription.update({
        where: { id: subId },
        data: {
          planId: nextPlanId,
          startDate: nextStartDate,
          endDate: nextEndDate,
          durationDays: nextDurationDays,
          status: nextStatus,
          notes: nextNotes,
        },
        include: {
          plan: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      if (startChanged || endChanged) {
        await tx.customerActivity.create({
          data: {
            customerId,
            action: 'subscription_dates_updated',
            description: 'تاریخ شروع یا پایان اشتراک به صورت دستی تغییر یافت.',
            metadata: {
              subscriptionId: subId,
              previousStartDate: existing.startDate,
              newStartDate: nextStartDate,
              previousEndDate: existing.endDate,
              newEndDate: nextEndDate,
            },
            performedById: auth.adminUser.id,
          },
        });
      }

      if (planChanged) {
        await tx.customerActivity.create({
          data: {
            customerId,
            action: 'plan_changed',
            description: `پلن اشتراک از «${existing.plan?.name || 'بدون پلن'}» به «${nextPlan?.name || 'بدون پلن'}» تغییر یافت.`,
            metadata: {
              subscriptionId: subId,
              previousPlanId: existing.planId,
              previousPlanName: existing.plan?.name || null,
              newPlanId: nextPlanId,
              newPlanName: nextPlan?.name || null,
            },
            performedById: auth.adminUser.id,
          },
        });
      }

      return updated;
    });

    return successResponse(
      { subscription: serializeSubscription(updatedSubscription) },
      'اشتراک با موفقیت به‌روزرسانی شد.'
    );
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش اشتراک', [], 500);
  }
}
