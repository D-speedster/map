import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { errorResponse, unauthorizedResponse } from '@/lib/api-response';

/**
 * بررسی احراز هویت و دسترسی RBAC برای ماژول مدیریت فروش
 * اگر نقش کاربر Administrator باشد یا مجوز sales:read / sales:write داشته باشد مجاز است.
 */
export async function requireSalesAccess(mode = 'read') {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return { error: unauthorizedResponse() };
  }

  const adminUser = await prisma.adminUser.findUnique({
    where: { id: session.user.id },
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (!adminUser || !adminUser.isActive) {
    return { error: unauthorizedResponse() };
  }

  const roleName = adminUser.role?.name;
  if (roleName === 'Administrator') {
    return { session, adminUser };
  }

  const permissionNames = (adminUser.role?.permissions || []).map((rp) => rp.permission.name);
  const allowed =
    mode === 'write'
      ? permissionNames.includes('sales:write') || permissionNames.includes('sales:read')
      : permissionNames.includes('sales:read') || permissionNames.includes('sales:write');

  if (!allowed) {
    return { error: errorResponse('شما مجوز دسترسی به ماژول مدیریت فروش را ندارید.', [], 403) };
  }

  return { session, adminUser };
}
