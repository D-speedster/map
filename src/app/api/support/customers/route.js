import { prisma } from '@/lib/prisma';
import { serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { customerSearchWhere } from '@/lib/sales-utils';

export const dynamic = 'force-dynamic';

/** جست‌وجوی سریع مشتری برای اتصال به تیکت (نام یا کد پروژه)، یا دریافت یک مشتری با id. */
export async function GET(request) {
  const auth = await requireAccess('support', 'read');
  if (auth.error) return auth.error;
  try {
    const sp = new URL(request.url).searchParams;
    const id = (sp.get('id') || '').trim();
    if (id) {
      const customer = await prisma.customer.findUnique({
        where: { id },
        select: { id: true, name: true, projectCode: true, isArchived: true },
      });
      return successResponse({ customers: customer ? [customer] : [] });
    }
    const q = (sp.get('q') || '').trim();
    if (!q) return successResponse({ customers: [] });
    const customers = await prisma.customer.findMany({
      where: customerSearchWhere(q),
      select: { id: true, name: true, projectCode: true, isArchived: true },
      orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
      take: 8,
    });
    return successResponse({ customers });
  } catch (err) {
    return serverErrorResponse('خطا در جست‌وجوی مشتری', err);
  }
}
