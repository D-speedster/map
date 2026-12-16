import { parseAmount, parseProjectCode } from '@/lib/sales-utils';

/**
 * منطق مدیریت پلن‌ها: اعتبارسنجی فیلدها و حذف/ادغام پلن.
 *
 * حذف پلن:
 * - اگر پلن اشتراک دارد، باید پلن مقصد داده شود تا اشتراک‌ها به آن منتقل شوند.
 * - اگر پلن از Map.ir آمده (sourceId دارد)، یک PlanSourceAlias ثبت می‌شود تا ورود بعدی
 *   آن را دوباره نسازد و اشتراک‌هایش را به پلن مقصد (یا بدون پلن) وصل کند.
 */

/** فیلدهای ورودی پلن را بررسی می‌کند. فقط فیلدهای موجود در body برگردانده می‌شوند. */
export function parsePlanInput(body, { partial = false } = {}) {
  const data = {};
  const errors = [];
  const has = (k) => body && Object.prototype.hasOwnProperty.call(body, k);
  const blank = (v) => v === null || v === undefined || (typeof v === 'string' && !v.trim());

  if (!partial || has('name')) {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) errors.push('نام پلن الزامی است.');
    else data.name = name;
  }
  if (has('description')) {
    data.description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null;
  }
  if (has('durationDays')) {
    if (blank(body.durationDays)) data.durationDays = null;
    else {
      const n = parseProjectCode(body.durationDays);
      if (!Number.isInteger(n) || n <= 0) errors.push('مدت پلن باید عدد صحیح مثبت باشد.');
      else data.durationDays = n;
    }
  }
  if (has('price')) {
    if (blank(body.price)) data.price = null;
    else {
      const n = parseAmount(body.price);
      if (n === undefined) errors.push('مبلغ پلن معتبر نیست.');
      else data.price = n;
    }
  }
  if (has('isActive')) {
    if (typeof body.isActive !== 'boolean') errors.push('وضعیت پلن معتبر نیست.');
    else data.isActive = body.isActive;
  }
  return { data, errors };
}

export class PlanDeleteError extends Error {
  constructor(message, status = 400, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * پلن‌ها را حذف می‌کند و در صورت نیاز اشتراک‌هایشان را به targetPlanId منتقل می‌کند.
 * همه‌چیز در یک تراکنش انجام می‌شود.
 */
export async function deletePlans(prisma, { ids, targetPlanId = null, adminUserId = null, ipAddress = null, userAgent = null }) {
  const uniqueIds = [...new Set((ids || []).filter((x) => typeof x === 'string' && x))];
  if (uniqueIds.length === 0) throw new PlanDeleteError('هیچ پلنی انتخاب نشده است.');
  const target = targetPlanId || null;
  if (target && uniqueIds.includes(target)) {
    throw new PlanDeleteError('پلن مقصد نمی‌تواند جزو پلن‌های در حال حذف باشد.');
  }

  return prisma.$transaction(async (tx) => {
    const plans = await tx.plan.findMany({
      where: { id: { in: uniqueIds } },
      include: { _count: { select: { subscriptions: true } } },
    });
    if (plans.length !== uniqueIds.length) throw new PlanDeleteError('برخی از پلن‌ها پیدا نشدند.', 404);

    let targetPlan = null;
    if (target) {
      targetPlan = await tx.plan.findUnique({ where: { id: target } });
      if (!targetPlan) throw new PlanDeleteError('پلن مقصد پیدا نشد.', 404);
    }

    const used = plans.filter((p) => p._count.subscriptions > 0);
    if (used.length > 0 && !targetPlan) {
      throw new PlanDeleteError(
        'برخی از پلن‌های انتخاب‌شده اشتراک دارند؛ برای حذفشان یک پلن مقصد انتخاب کنید تا اشتراک‌ها به آن منتقل شوند.',
        409,
        used.map((p) => `${p.name}: ${p._count.subscriptions} اشتراک`)
      );
    }

    const moved = targetPlan
      ? (await tx.subscription.updateMany({ where: { planId: { in: uniqueIds } }, data: { planId: targetPlan.id } })).count
      : 0;

    // aliasهایی که قبلاً به این پلن‌ها اشاره می‌کردند به مقصد جدید منتقل می‌شوند
    await tx.planSourceAlias.updateMany({
      where: { planId: { in: uniqueIds } },
      data: { planId: targetPlan ? targetPlan.id : null },
    });
    for (const p of plans) {
      if (!p.sourceId) continue;
      await tx.planSourceAlias.upsert({
        where: { sourceId: p.sourceId },
        create: { sourceId: p.sourceId, planId: targetPlan ? targetPlan.id : null, planName: p.name },
        update: { planId: targetPlan ? targetPlan.id : null, planName: p.name },
      });
    }

    await tx.plan.deleteMany({ where: { id: { in: uniqueIds } } });

    await tx.auditLog.create({
      data: {
        action: 'plan_delete',
        entityType: 'Plan',
        entityId: uniqueIds.length === 1 ? uniqueIds[0] : null,
        adminUserId,
        ipAddress,
        userAgent,
        metadata: {
          plans: plans.map((p) => ({ id: p.id, name: p.name, sourceId: p.sourceId, subscriptions: p._count.subscriptions })),
          target: targetPlan ? { id: targetPlan.id, name: targetPlan.name } : null,
          movedSubscriptions: moved,
        },
      },
    });

    return { deleted: plans.length, movedSubscriptions: moved, target: targetPlan ? { id: targetPlan.id, name: targetPlan.name } : null };
  });
}
