import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse, unauthorizedResponse } from '@/lib/api-response';
import { changeStatusToken } from '@/lib/status-token';

async function update(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorizedResponse();
  if (session.user.role !== 'Administrator') return errorResponse('دسترسی ندارید.', [], 403);
  const remove = request.method === 'DELETE';
  let token = null;
  if (!remove) {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return errorResponse('درخواست نامعتبر است.');
    const body = await request.json().catch(() => null);
    token = body?.token ?? '';
  }
  try {
    const status = await changeStatusToken(prisma, session.user, token);
    if (status !== 200) return errorResponse('فقط مقدار توکن را بدون نام هدر وارد کنید.', [], status);
    return successResponse({}, remove ? 'توکن پنل حذف شد.' : 'توکن برای بررسی‌های بعدی ذخیره شد.');
  } catch {
    return errorResponse('تغییر توکن انجام نشد. تنظیمات سرور و دیتابیس را بررسی کنید.', [], 500);
  }
}

export const PUT = update;
export const DELETE = update;
