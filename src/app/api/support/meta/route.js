import { prisma } from '@/lib/prisma';
import { serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { canAccess } from '@/lib/access';
import { loadAssignees } from '@/lib/tickets-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAccess('support', 'read');
  if (auth.error) return auth.error;
  try {
    return successResponse({
      me: { id: auth.adminUser.id, fullName: auth.adminUser.fullName },
      canWrite: canAccess(auth.adminUser, 'support', 'write'),
      canViewSales: canAccess(auth.adminUser, 'sales', 'read'),
      assignees: await loadAssignees(prisma),
    });
  } catch (err) {
    return serverErrorResponse('خطا در دریافت اطلاعات پشتیبانی', err);
  }
}
