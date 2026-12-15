import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { deletePlans, PlanDeleteError } from '@/lib/plan-admin';

/** حذف یک یا چند پلن. body: { ids: string[], targetPlanId?: string } */
export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const result = await deletePlans(prisma, {
      ids: Array.isArray(body?.ids) ? body.ids : [],
      targetPlanId: typeof body?.targetPlanId === 'string' && body.targetPlanId ? body.targetPlanId : null,
      adminUserId: auth.adminUser.id,
      ipAddress: request.headers.get('x-forwarded-for') || null,
      userAgent: request.headers.get('user-agent') || null,
    });
    const msg = result.movedSubscriptions
      ? `${result.deleted} پلن حذف شد و ${result.movedSubscriptions} اشتراک به «${result.target.name}» منتقل شد.`
      : `${result.deleted} پلن حذف شد.`;
    return successResponse(result, msg);
  } catch (err) {
    if (err instanceof PlanDeleteError) return errorResponse(err.message, err.details, err.status);
    console.error(err);
    // کلاینت Prisma قدیمی (سرور قبل از migrate/generate اجرا شده) مدل PlanSourceAlias را ندارد
    if (!prisma.planSourceAlias || /PlanSourceAlias/.test(err?.message || '')) {
      return errorResponse(
        'کلاینت Prisma به‌روز نیست: سرور را ببندید، دستور npm run db:deploy را بزنید و سرور را با npm run dev دوباره اجرا کنید.',
        [String(err?.message || err)],
        500
      );
    }
    return errorResponse('خطا در حذف پلن', [String(err?.message || err)], 500);
  }
}
