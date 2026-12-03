import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse } from '@/lib/api-response';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();
  try {
    const roles = await prisma.role.findMany({ orderBy: { name: 'asc' } });
    return successResponse({ roles });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت نقش‌ها', [], 500);
  }
}
