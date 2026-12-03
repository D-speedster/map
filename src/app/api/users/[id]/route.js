import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

export async function GET(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const user = await prisma.adminUser.findUnique({
      where: { id: params.id },
      include: { role: { select: { id: true, name: true } } },
    });
    if (!user) return notFoundResponse('کاربر یافت نشد');
    const { password, ...safeUser } = user;
    return successResponse({ user: safeUser });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت کاربر', [], 500);
  }
}

export async function PUT(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const body = await request.json();
    const { fullName, email, roleId, password } = body;

    const updateData = {};
    if (fullName) updateData.fullName = fullName;
    if (email) updateData.email = email;
    if (roleId) updateData.roleId = roleId;
    if (password) updateData.password = await bcrypt.hash(password, 12);

    const user = await prisma.adminUser.update({
      where: { id: params.id },
      data: updateData,
      include: { role: { select: { id: true, name: true } } },
    });
    const { password: _, ...safeUser } = user;
    return successResponse({ user: safeUser }, 'کاربر با موفقیت ویرایش شد');
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش کاربر', [], 500);
  }
}
