import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { serverErrorResponse, successResponse, unauthorizedResponse } from '@/lib/api-response';
import { loadStatusOverview } from '@/lib/service-status-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorizedResponse();
  try {
    return successResponse(await loadStatusOverview(prisma));
  } catch (err) {
    return serverErrorResponse('خطا در دریافت وضعیت سرویس‌ها', err);
  }
}
