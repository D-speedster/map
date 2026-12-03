import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse } from '@/lib/api-response';

export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId') || '';

    const where = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;

    const services = await prisma.service.findMany({
      where,
      include: { category: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const categories = await prisma.serviceCategory.findMany({ orderBy: { name: 'asc' } });
    return successResponse({ services, categories });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت سرویس‌ها', [], 500);
  }
}

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const body = await request.json();
    const { name, slug, description, categoryId, metadata } = body;

    if (!name || !slug || !categoryId) {
      return errorResponse('نام، slug و دسته‌بندی الزامی است', ['required fields missing']);
    }

    const existing = await prisma.service.findUnique({ where: { slug } });
    if (existing) return errorResponse('این slug قبلاً استفاده شده است', ['duplicate slug']);

    const service = await prisma.service.create({
      data: { name, slug, description, categoryId, metadata: metadata || null, isActive: true },
      include: { category: { select: { id: true, name: true } } },
    });
    return successResponse({ service }, 'سرویس با موفقیت ایجاد شد', 201);
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ایجاد سرویس', [], 500);
  }
}
