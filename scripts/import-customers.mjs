import { parseSourceDate } from '../src/lib/dates.js';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  jalaaliMonthLength,
  toGregorian,
  getTehranJalaaliFromDate,
} from '../src/lib/jalali.js';

const prisma = new PrismaClient();
const MIGRATION_BATCH_ID = 'map_ir_csv_v1';

function parseJalaliDateTimeTehran(raw) {
  const match = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/.exec((raw || '').trim());
  if (!match) {
    return { valid: false, error: `فرمت تاریخ نامعتبر: ${raw}` };
  }

  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  const hh = Number(match[4]);
  const mm = Number(match[5]);
  const ss = Number(match[6]);

  if (jm < 1 || jm > 12) {
    return { valid: false, error: `ماه شمسی نامعتبر: ${raw}` };
  }
  const maxDay = jalaaliMonthLength(jy, jm);
  if (jd < 1 || jd > maxDay) {
    return { valid: false, error: `روز شمسی نامعتبر (${jd} در ماه ${jm} سال ${jy}): ${raw}` };
  }
  if (hh > 23 || mm > 59 || ss > 59) {
    return { valid: false, error: `ساعت نامعتبر: ${raw}` };
  }

  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const iso = [gy, gm, gd].map((n) => String(n).padStart(2, '0')).join('-');
  const utcDate = parseSourceDate(iso + 'T' + match.slice(4).join(':'));
  if (!utcDate) return { valid: false, error: 'تاریخ نامعتبر' };

  // اعتبارسنجی معکوس در منطقه زمانی Asia/Tehran
  const roundTrip = getTehranJalaaliFromDate(utcDate);
  if (!roundTrip || roundTrip.jy !== jy || roundTrip.jm !== jm || roundTrip.jd !== jd) {
    return { valid: false, error: `عدم تطابق تبدیل معکوس برای ${raw}` };
  }

  return { valid: true, date: utcDate };
}

function parseCsvRows(csvText) {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('فایل CSV خالی است یا هدر ندارد.');
  }

  const rows = [];
  for (let i = 1; i < lines.length; i += 1) {
    const parts = lines[i].split(',');
    if (parts.length < 5) {
      throw new Error(`ساختار ستون در خط ${i + 1} نامعتبر است.`);
    }
    const [section, projectName, projectCodeRaw, planName, dateJalali] = parts.map((p) => p.trim());
    const projectCode = projectCodeRaw ? Number(projectCodeRaw) : null;
    if (projectCodeRaw && (!Number.isInteger(projectCode) || !Number.isSafeInteger(projectCode))) {
      throw new Error(`کد پروژه نامعتبر در خط ${i + 1}: ${projectCodeRaw}`);
    }

    rows.push({
      rowNumber: i,
      externalRef: `${MIGRATION_BATCH_ID}:row_${i}`,
      section,
      rawProjectName: projectName,
      customerName: projectName || `نامشخص - کد ${projectCode}`,
      isIncompleteName: !projectName,
      projectCode,
      planName,
      dateJalali,
    });
  }
  return rows;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isApply = args.has('--apply');
  const createMissingPlans = args.has('--create-missing-plans');

  const csvPath = path.resolve(process.cwd(), 'map_ir_customers_import.csv');
  const csvText = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsvRows(csvText);

  const [existingCustomerCount, existingSubCount, existingPlans, existingImported] = await Promise.all([
    prisma.customer.count(),
    prisma.subscription.count(),
    prisma.plan.findMany({ select: { id: true, name: true } }),
    prisma.customer.findMany({
      where: { externalRef: { startsWith: `${MIGRATION_BATCH_ID}:` } },
      select: { externalRef: true },
    }),
  ]);

  const existingPlanMap = new Map(existingPlans.map((p) => [p.name, p.id]));
  const alreadyImportedSet = new Set(existingImported.map((c) => c.externalRef));

  const uniqueCsvPlans = Array.from(new Set(rows.map((r) => r.planName).filter(Boolean)));
  const missingPlans = uniqueCsvPlans.filter((name) => !existingPlanMap.has(name));

  // بررسی اعتبار تمام تاریخ‌ها
  const dateErrors = [];
  const validatedRows = rows.map((row) => {
    const parsedDate = parseJalaliDateTimeTehran(row.dateJalali);
    if (!parsedDate.valid) {
      dateErrors.push({ rowNumber: row.rowNumber, error: parsedDate.error });
    }
    return {
      ...row,
      endDate: parsedDate.valid ? parsedDate.date : null,
      isActiveRow: row.section === 'فعال' || row.section === 'ماهانه',
    };
  });

  // شناسایی نام‌ها و کدهای تکراری در فایل
  const nameCounts = new Map();
  const codeCounts = new Map();
  for (const r of validatedRows) {
    nameCounts.set(r.customerName, (nameCounts.get(r.customerName) || 0) + 1);
    if (r.projectCode !== null) {
      codeCounts.set(r.projectCode, (codeCounts.get(r.projectCode) || 0) + 1);
    }
  }
  const duplicateNames = Array.from(nameCounts.entries()).filter(([, c]) => c > 1);
  const duplicateCodes = Array.from(codeCounts.entries()).filter(([, c]) => c > 1);
  const incompleteRows = validatedRows.filter((r) => r.isIncompleteName);

  const summary = {
    mode: isApply ? 'APPLY' : 'DRY_RUN',
    beforeDb: { customers: existingCustomerCount, subscriptions: existingSubCount, plans: existingPlans.length },
    totalCsvRows: validatedRows.length,
    activeRows: validatedRows.filter((r) => r.isActiveRow).length,
    inactiveRows: validatedRows.filter((r) => !r.isActiveRow).length,
    alreadyImportedCount: validatedRows.filter((r) => alreadyImportedSet.has(r.externalRef)).length,
    missingPlans,
    dateValidationErrors: dateErrors,
    incompleteRows: incompleteRows.map((r) => ({
      rowNumber: r.rowNumber,
      assignedName: r.customerName,
      projectCode: r.projectCode,
      planName: r.planName,
      dateJalali: r.dateJalali,
    })),
    duplicateNames,
    duplicateCodes,
  };

  if (!isApply) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (dateErrors.length > 0) {
    throw new Error(`خطای اعتبارسنجی تاریخ در ${dateErrors.length} ردیف وجود دارد.`);
  }

  if (missingPlans.length > 0 && !createMissingPlans) {
    throw new Error(
      `پلن‌های زیر در دیتابیس وجود ندارند و بدون تأیید ایجاد نمی‌شوند: ${missingPlans.join('، ')}`
    );
  }

  let insertedCustomers = 0;
  let insertedSubscriptions = 0;
  let skippedAlreadyImported = 0;

  await prisma.$transaction(async (tx) => {
    if (createMissingPlans) {
      for (const planName of missingPlans) {
        const createdPlan = await tx.plan.upsert({
          where: { name: planName },
          update: {},
          create: { name: planName, isActive: true },
        });
        existingPlanMap.set(planName, createdPlan.id);
      }
    }

    for (const row of validatedRows) {
      if (alreadyImportedSet.has(row.externalRef)) {
        skippedAlreadyImported += 1;
        continue;
      }

      const planId = row.planName ? existingPlanMap.get(row.planName) || null : null;

      const customer = await tx.customer.create({
        data: {
          name: row.customerName,
          projectCode: row.projectCode,
          description: null,
          source: 'csv',
          externalRef: row.externalRef,
          isArchived: false,
        },
      });
      insertedCustomers += 1;

      await tx.subscription.create({
        data: {
          customerId: customer.id,
          planId,
          status: row.isActiveRow ? 'active' : 'expired',
          startDate: null,
          endDate: row.endDate,
          durationDays: null,
          notes: null,
        },
      });
      insertedSubscriptions += 1;

      await tx.customerActivity.create({
        data: {
          customerId: customer.id,
          action: 'bulk_imported',
          description: `ورود اولیه مشتری «${customer.name}» از فایل CSV (${row.section}).`,
          metadata: {
            migrationBatch: MIGRATION_BATCH_ID,
            externalRef: row.externalRef,
            section: row.section,
            dateJalali: row.dateJalali,
          },
        },
      });
    }
  });

  console.log(
    JSON.stringify(
      {
        ...summary,
        insertedCustomers,
        insertedSubscriptions,
        skippedAlreadyImported,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error('IMPORT_ERROR:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
