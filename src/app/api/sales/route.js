import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import {
  computeDurationDays,
  parseNullableDate,
  serializePlan,
  serializeSubscription,
} from '@/lib/sales-utils';

function normalizeDigits(str) {
  return str
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export async function GET(request) {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const rawSearch = (searchParams.get('search') || '').trim();
    const search = normalizeDigits(rawSearch);
    const planId = (searchParams.get('planId') || '').trim();
    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '15', 10) || 15));

    const where = { isArchived: false };

    if (search) {
      const numericCode = /^\d+$/.test(search) ? Number(search) : null;
      const isPgInt32 =
        numericCode !== null &&
        Number.isInteger(numericCode) &&
        numericCode >= -2147483648 &&
        numericCode <= 2147483647;

      where.OR = [
        { name: { contains: rawSearch, mode: 'insensitive' } },
        ...(search !== rawSearch ? [{ name: { contains: search, mode: 'insensitive' } }] : []),
        ...(isPgInt32 ? [{ projectCode: numericCode }] : []),
      ];
    }

    if (planId === 'none') {
      where.subscriptions = {
        none: { status: 'active' },
      };
    } else if (planId) {
      where.subscriptions = {
        some: {
          status: 'active',
          planId,
        },
      };
    }

    const [customersRaw, total, plansRaw] = await Promise.all([
      prisma.customer.findMany({
        where,
        include: {
          subscriptions: {
            where: { status: 'active' },
            include: { plan: true },
            take: 1,
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.customer.count({ where }),
      prisma.plan.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    let mapped = customersRaw.map((c) => {
      const activeSub = c.subscriptions[0] ? serializeSubscription(c.subscriptions[0]) : null;
      return {
        id: c.id,
        name: c.name,
        projectCode: c.projectCode,
        description: c.description,
        source: c.source,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        activeSubscription: activeSub,
        planName: activeSub?.plan?.name || null,
        endDate: activeSub?.endDate || null,
      };
    });

    if (sortBy === 'endDate') {
      mapped.sort((a, b) => {
        const aTime = a.endDate ? new Date(a.endDate).getTime() : null;
        const bTime = b.endDate ? new Date(b.endDate).getTime() : null;
        if (aTime === null && bTime === null) return 0;
        if (aTime === null) return 1;
        if (bTime === null) return -1;
        return sortOrder === 'asc' ? aTime - bTime : bTime - aTime;
      });
    }

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const paginatedCustomers = mapped.slice(startIdx, startIdx + pageSize);

    return successResponse({
      customers: paginatedCustomers,
      plans: plansRaw.map(serializePlan),
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
      },
    });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت فهرست مشتریان', [], 500);
  }
}

export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      return errorResponse('نام پروژه / مشتری الزامی است.', ['name is required'], 400);
    }

    let projectCode = null;
    if (body?.projectCode !== undefined && body?.projectCode !== null && String(body.projectCode).trim() !== '') {
      const num = Number(String(body.projectCode).trim());
      if (!Number.isInteger(num) || !Number.isSafeInteger(num)) {
        return errorResponse('کد پروژه باید یک عدد صحیح باشد.', ['invalid projectCode'], 400);
      }
      projectCode = num;
    }

    const description =
      typeof body?.description === 'string' && body.description.trim()
        ? body.description.trim()
        : null;

    const planId =
      typeof body?.planId === 'string' && body.planId.trim() ? body.planId.trim() : null;
    const startDate = parseNullableDate(body?.startDate);
    const endDate = parseNullableDate(body?.endDate);

    if (startDate === undefined || endDate === undefined) {
      return errorResponse('فرمت تاریخ شروع یا پایان معتبر نیست.', ['invalid date'], 400);
    }
    if (startDate && endDate && endDate < startDate) {
      return errorResponse('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', ['invalid date range'], 400);
    }

    const createdCustomer = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.create({
        data: {
          name,
          projectCode,
          description,
          source: 'manual',
        },
      });

      await tx.customerActivity.create({
        data: {
          customerId: customer.id,
          action: 'customer_created',
          description: `حساب مشتری «${customer.name}» ایجاد شد.`,
          metadata: { name: customer.name, projectCode: customer.projectCode },
          performedById: auth.adminUser.id,
        },
      });

      if (description) {
        await tx.customerNote.create({
          data: {
            customerId: customer.id,
            content: description,
            createdById: auth.adminUser.id,
          },
        });
      }

      if (planId || startDate || endDate) {
        let plan = null;
        if (planId) {
          plan = await tx.plan.findUnique({ where: { id: planId } });
          if (!plan) {
            throw new Error('PLAN_NOT_FOUND');
          }
        }

        const durationDays = computeDurationDays(startDate, endDate);
        await tx.subscription.create({
          data: {
            customerId: customer.id,
            planId: plan ? plan.id : null,
            status: 'active',
            startDate,
            endDate,
            durationDays,
            createdById: auth.adminUser.id,
          },
        });

        await tx.customerActivity.create({
          data: {
            customerId: customer.id,
            action: 'subscription_created',
            description: plan
              ? `اشتراک اولیه با پلن «${plan.name}» ثبت شد.`
              : 'اشتراک اولیه برای مشتری ثبت شد.',
            metadata: {
              planId: plan?.id || null,
              planName: plan?.name || null,
              startDate,
              endDate,
            },
            performedById: auth.adminUser.id,
          },
        });
      }

      return customer;
    });

    return successResponse({ customer: createdCustomer }, 'مشتری جدید با موفقیت ثبت شد.', 201);
  } catch (err) {
    if (err?.message === 'PLAN_NOT_FOUND') {
      return errorResponse('پلن انتخاب‌شده یافت نشد.', ['plan not found'], 404);
    }
    console.error(err);
    return errorResponse('خطا در ثبت مشتری جدید', [], 500);
  }
}
