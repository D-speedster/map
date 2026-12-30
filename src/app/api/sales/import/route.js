import { prisma } from '@/lib/prisma';
import { normalizeAccountType } from '@/lib/account-types';
import { errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { parseNullableDate, parseProjectCode } from '@/lib/sales-utils';

/**
 * ساختار آماده برای ورود گروهی از فایل Excel / CSV یا همگام‌سازی خواندنی آینده.
 * قوانین:
 * - رنگ سلول‌ها نادیده گرفته می‌شود.
 * - ردیف‌های با نام یا کد پروژه تکراری حذف نمی‌شوند.
 * - مقادیر نامشخص (مبلغ، تاریخ شروع/پایان واقعی) به صورت null ذخیره می‌شوند.
 * - متن ستون توضیحات به عنوان یادداشت اولیه ثبت می‌شود.
 */
export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const rows = Array.isArray(body?.rows) ? body.rows : null;
    const source = body?.source === 'csv' ? 'csv' : 'excel';

    if (!rows || rows.length === 0) {
      return errorResponse('لیست ردیف‌های ورودی خالی است.', ['rows required'], 400);
    }

    if (rows.length > 500) {
      return errorResponse('در هر مرحله حداکثر ۵۰۰ ردیف قابل ورود است.', ['too many rows'], 400);
    }

    const imported = [];
    const skipped = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i] || {};
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      if (!name) {
        skipped.push({ index: i + 1, reason: 'نام پروژه خالی است' });
        continue;
      }

      const projectCode = parseProjectCode(row.projectCode);
      if (projectCode === undefined) {
        skipped.push({ index: i + 1, reason: 'کد پروژه نامعتبر است' });
        continue;
      }

      const planName = typeof row.planName === 'string' ? row.planName.trim() : '';
      const rawDate = parseNullableDate(row.date);
      const validDate = rawDate === undefined ? null : rawDate;
      const description =
        typeof row.description === 'string' && row.description.trim()
          ? row.description.trim()
          : null;

      const created = await prisma.$transaction(async (tx) => {
        const customer = await tx.customer.create({
          data: {
            name,
            accountType: normalizeAccountType(row.account_type ?? row.accountType),
            projectCode,
            description,
            source,
          },
        });

        await tx.customerActivity.create({
          data: {
            customerId: customer.id,
            action: 'bulk_imported',
            description: `مشتری «${customer.name}» از طریق ورود گروهی (${source}) ثبت شد.`,
            metadata: {
              source,
              rowNumber: i + 1,
              importedDate: validDate,
              planName: planName || null,
            },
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

        if (planName || validDate) {
          let plan = null;
          if (planName) {
            plan = await tx.plan.upsert({
              where: { name: planName },
              update: {},
              create: { name: planName, isActive: true },
            });
          }

          await tx.subscription.create({
            data: {
              customerId: customer.id,
              planId: plan ? plan.id : null,
              status: 'active',
              startDate: null,
              endDate: validDate,
              durationDays: null,
              createdById: auth.adminUser.id,
            },
          });
        }

        return customer;
      });

      imported.push(created.id);
    }

    return successResponse(
      {
        importedCount: imported.length,
        skippedCount: skipped.length,
        skipped,
      },
      `${imported.length} مشتری با موفقیت وارد سیستم شد.`,
      201
    );
  } catch (err) {
    console.error(err);
    return errorResponse('خطا در ورود گروهی اطلاعات', [], 500);
  }
}
