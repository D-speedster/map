import { prisma } from '@/lib/prisma';
import { requireSalesAccess } from '@/lib/sales-auth';
import { parseProjectCode } from '@/lib/sales-utils';
import { customerProjects, dailyQuota } from '@/lib/customer-projects';
import { canAccess } from '@/lib/access';
import { successResponse, errorResponse, notFoundResponse } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;
  const params = new URL(request.url).searchParams;
  const code = parseProjectCode(params.get('code'));
  if (params.has('code') && code == null) return errorResponse('کد پروژه معتبر نیست.');
  try {
    const projects = await customerProjects(prisma, code, params.get('customer'));
    if (code != null && !projects.length) return notFoundResponse('پروژه پیدا نشد.');
    if (code != null && projects.length > 1) {
      return errorResponse('کد پروژه تکراری است. پروژه را از فهرست مشتریان انتخاب کنید.', [], 409);
    }
    if (code != null && canAccess(auth.adminUser, 'sales', 'write')) {
      const plans = await prisma.plan.findMany({
        where: { isActive: true }, select: { id: true, name: true, description: true },
      });
      projects[0].planOptions = plans.map(p => ({ id: p.id, name: p.name, quota: dailyQuota(p) }))
        .sort((a, b) => a.quota - b.quota);
    }
    const response = successResponse({ projects });
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch {
    return errorResponse('دریافت پروژه‌ها از مشتریان انجام نشد.', [], 500);
  }
}
