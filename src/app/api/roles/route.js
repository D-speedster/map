import { requireAccess, roleSelection } from '@/lib/authorization';
import { canManageRole } from '@/lib/access';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET() {
  const auth = await requireAccess('users', 'read');
  if (auth.error) return auth.error;
  try {
    const roles = await prisma.role.findMany({ select: roleSelection, orderBy: { name: 'asc' } });
    return successResponse({
      roles: roles.filter((role) => canManageRole(auth.adminUser, role)).map(({ id, name }) => ({ id, name })),
    });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت نقش‌ها', [], 500);
  }
}
