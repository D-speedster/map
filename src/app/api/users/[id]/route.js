import { requireAccess, checkUserChange } from '@/lib/authorization';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, notFoundResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

export async function GET(request, { params }) {
  const auth = await requireAccess('users', 'read');
  if (auth.error) return auth.error;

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
  const auth = await requireAccess('users', 'write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return errorResponse('درخواست نامعتبر است.');
    const { fullName, email, roleId, password } = body;

    if ([email, fullName, password].some((v) => v !== undefined && (typeof v !== 'string' || !v.trim())) || password?.length < 8) {
      return errorResponse('اطلاعات کاربر معتبر نیست. رمز عبور باید حداقل ۸ کاراکتر باشد.');
    }
    const denied = await checkUserChange(auth.adminUser, { userId: params.id, roleId });
    if (denied) return denied;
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
    if (err?.code === 'P2002') return errorResponse('نام کاربری یا ایمیل تکراری است.', ['duplicate'], 409);
    console.error(err);
    return errorResponse('خطا در ویرایش کاربر', [], 500);
  }
}
