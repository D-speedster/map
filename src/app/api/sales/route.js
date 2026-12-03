import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { successResponse, unauthorizedResponse } from '@/lib/api-response';

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  return successResponse({ sales: [], total: 0, message: 'این بخش در حال توسعه است' }, 'ساختار آماده است');
}
