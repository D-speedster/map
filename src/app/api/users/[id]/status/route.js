import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse } from '@/lib/api-response';

export async function PATCH(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const body = await request.json();
    const { isActive } = body;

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
