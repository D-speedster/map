import { normalizeDigits } from '@/lib/sales-utils';
import { prisma } from '@/lib/prisma';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import {
  computeRemainingDaysTehran,
  getJalaaliMonthUtcRange,
  getTehranJalaaliFromDate,
  getTehranTodayJalaali,
  toPersianDigits,
} from '@/lib/jalali';

export async function GET(request) {
  const auth = await requireSalesAccess('read');
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const today = getTehranTodayJalaali();

    const rawYear = searchParams.get('year');
    const rawMonth = searchParams.get('month');
    const year = rawYear !== null ? Number(rawYear) : today.jy;
    const month = rawMonth !== null ? Number(rawMonth) : today.jm;

    if (!Number.isInteger(year) || year < 1350 || year > 1500) {
      return errorResponse('سال شمسی انتخاب‌شده معتبر نیست.', ['invalid year'], 400);
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return errorResponse('ماه شمسی انتخاب‌شده معتبر نیست.', ['invalid month'], 400);
    }

    const { startUtc, endUtc, daysInMonth } = getJalaaliMonthUtcRange(year, month);

    const rawDay = searchParams.get('day');
    let selectedDay = null;
    if (rawDay !== null && rawDay !== '') {
      const parsedDay = Number(rawDay);
      if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > daysInMonth) {
        return errorResponse('روز انتخاب‌شده در ماه معتبر نیست.', ['invalid day'], 400);
      }
      selectedDay = parsedDay;
    }

    const search = normalizeDigits((searchParams.get('search') || '').trim().toLowerCase());
    const planId = (searchParams.get('planId') || '').trim();
    const sortOrder = searchParams.get('sortOrder') === 'desc' ? 'desc' : 'asc';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '15', 10) || 15));

    const [subscriptions, plans] = await Promise.all([
      prisma.subscription.findMany({
        where: {
          status: 'active',
          endDate: {
            gte: startUtc,
            lte: endUtc,
          },
          customer: {
            isArchived: false,
          },
        },
        select: {
          id: true,
          endDate: true,
          plan: {
            select: {
              id: true,
              name: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              projectCode: true,
            },
          },
        },
        orderBy: { endDate: 'asc' },
      }),
      prisma.plan.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const now = new Date();
    const dayCounts = {};
    for (let d = 1; d <= daysInMonth; d += 1) {
      dayCounts[d] = 0;
    }

    let remainingInMonth = 0;
    let overdueActiveInMonth = 0;

    const normalized = subscriptions.map((sub) => {
      const jDate = getTehranJalaaliFromDate(sub.endDate);
      const jalaliDay = jDate?.jd || 1;
      const remainingDays = computeRemainingDaysTehran(sub.endDate, now);

      if (dayCounts[jalaliDay] !== undefined) {
        dayCounts[jalaliDay] += 1;
      }

      if (remainingDays !== null) {
        if (remainingDays >= 0) {
          remainingInMonth += 1;
        } else {
          overdueActiveInMonth += 1;
        }
      }

      const endDateJalali = jDate
        ? `${toPersianDigits(jDate.jy)}/${toPersianDigits(String(jDate.jm).padStart(2, '0'))}/${toPersianDigits(String(jDate.jd).padStart(2, '0'))}`
        : null;

      return {
        subscriptionId: sub.id,
        customerId: sub.customer.id,
        customerName: sub.customer.name,
        projectCode: sub.customer.projectCode,
        planId: sub.plan?.id || null,
        planName: sub.plan?.name || null,
        endDate: sub.endDate,
        endDateJalali,
        jalaliDay,
        remainingDays,
      };
    });

    // فیلترهای جدول
    let filtered = normalized;
    if (selectedDay !== null) {
      filtered = filtered.filter((item) => item.jalaliDay === selectedDay);
    }
    if (search) {
      filtered = filtered.filter((item) => {
        const nameMatch = normalizeDigits(item.customerName.toLowerCase()).includes(search);
        const codeMatch =
          item.projectCode !== null &&
          item.projectCode !== undefined &&
          String(item.projectCode).includes(search);
        return nameMatch || codeMatch;
      });
    }
    if (planId === 'none') {
      filtered = filtered.filter((item) => !item.planId);
    } else if (planId) {
      filtered = filtered.filter((item) => item.planId === planId);
    }

    filtered.sort((a, b) => {
      const aTime = new Date(a.endDate).getTime();
      const bTime = new Date(b.endDate).getTime();
      return sortOrder === 'desc' ? bTime - aTime : aTime - bTime;
    });

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * pageSize;
    const paginatedItems = filtered.slice(startIdx, startIdx + pageSize);

    return successResponse({
      period: {
        year,
        month,
        daysInMonth,
        today,
      },
      summary: {
        totalInMonth: normalized.length,
        remainingInMonth,
        overdueActiveInMonth,
      },
      dayCounts,
      items: paginatedItems,
      plans,
      pagination: {
        page: safePage,
        pageSize,
        total: totalFiltered,
        totalPages,
      },
    });
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در دریافت زمان‌بندی انقضای اشتراک‌ها', [], 500);
  }
}
