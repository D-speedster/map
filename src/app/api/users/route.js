import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse } from '@/lib/api-response';
import bcrypt from 'bcryptjs';

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const users = await prisma.adminUser.findMany({
      where: search
        ? {
            OR: [
              { username: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {},
      include: { role: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const safeUsers = users.map(({ password, ...u }) => u);
    return successResponse({ users: safeUsers });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت کاربران', [], 500);
  }
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const body = await request.json();
    const { username, email, fullName, password, roleId } = body;

    if (!username || !email || !fullName || !password || !roleId) {
      return errorResponse('تمام فیلدها الزامی است', ['تمام فیلدها الزامی است']);
    }

    const existing = await prisma.adminUser.findFirst({
      where: { OR: [{ username }, { email }] },
    });
    if (existing) {
      return errorResponse('نام کاربری یا ایمیل قبلاً ثبت شده است', ['duplicate']);
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await prisma.adminUser.create({
      data: { username, email, fullName, password: hashed, roleId, isActive: true },
      include: { role: { select: { id: true, name: true } } },
    });

    const { password: _, ...safeUser } = user;
    return successResponse({ user: safeUser }, 'کاربر با موفقیت ایجاد شد', 201);
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ایجاد کاربر', [], 500);
  }
}
