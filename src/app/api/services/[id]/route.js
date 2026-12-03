import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from '@/lib/api-response';

export async function GET(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const service = await prisma.service.findUnique({
      where: { id: params.id },
      include: { category: true },
    });
    if (!service) return notFoundResponse('سرویس یافت نشد');
    return successResponse({ service });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت سرویس', [], 500);
  }
}

export async function PUT(request, { params }) {
  const session = await getServerSession(authOptions);
  if (!session) return unauthorizedResponse();

  try {
    const body = await request.json();
    const { name, description, categoryId, metadata } = body;

    const updateData = {};
    if (name) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (categoryId) updateData.categoryId = categoryId;
    if (metadata !== undefined) updateData.metadata = metadata;

    const service = await prisma.service.update({
      where: { id: params.id },
      data: updateData,
      include: { category: { select: { id: true, name: true } } },
    });
    return successResponse({ service }, 'سرویس با موفقیت ویرایش شد');
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ویرایش سرویس', [], 500);
  }
}
