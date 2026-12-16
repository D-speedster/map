import { requireAccess, checkUserChange } from '@/lib/authorization';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function PATCH(request, { params }) {
  const auth = await requireAccess('users', 'write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return errorResponse('درخواست نامعتبر است.');
    const isActive = body?.isActive;
    if (typeof isActive !== 'boolean') return errorResponse('وضعیت کاربر معتبر نیست.');
    const denied = await checkUserChange(auth.adminUser, { userId: params.id, isActive });
    if (denied) return denied;

    const user = await prisma.adminUser.update({
      where: { id: params.id },
      data: { isActive },
      select: { id: true, username: true, isActive: true },
    });
    return successResponse({ user }, 'وضعیت کاربر تغییر کرد');
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در تغییر وضعیت کاربر', [], 500);
  }
}
