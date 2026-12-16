import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { errorResponse, unauthorizedResponse, notFoundResponse } from '@/lib/api-response';
import { canAccess, canManageRole } from '@/lib/access';

export async function requireAccess(module, mode) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: unauthorizedResponse() };
  if (!canAccess(session.user, module, mode)) {
    return { error: errorResponse('مجوز انجام این عملیات را ندارید.', [], 403) };
  }
  return { session, adminUser: session.user };
}

export const roleSelection = {
  id: true, name: true,
  permissions: { select: { permission: { select: { name: true } } } },
};

export async function checkUserChange(actor, { userId, roleId, isActive }) {
  if (roleId !== undefined && (typeof roleId !== 'string' || !roleId.trim())) {
    return errorResponse('نقش معتبر نیست.');
  }
  if (userId) {
    const target = await prisma.adminUser.findUnique({
      where: { id: userId }, select: { role: { select: roleSelection } },
    });
    if (!target) return notFoundResponse('کاربر یافت نشد.');
    if (actor.id === userId && (isActive === false || (roleId && roleId !== target.role.id))) {
      return errorResponse('تغییر نقش یا غیرفعال کردن حساب خودتان مجاز نیست.', [], 403);
    }
    if (!canManageRole(actor, target.role)) return errorResponse('مجوز تغییر این کاربر را ندارید.', [], 403);
  }
  if (roleId) {
    const role = await prisma.role.findUnique({ where: { id: roleId }, select: roleSelection });
    if (!role) return notFoundResponse('نقش یافت نشد.');
    if (!canManageRole(actor, role)) return errorResponse('مجوز تخصیص این نقش را ندارید.', [], 403);
  }
  return null;
}
