import { prisma } from '@/lib/prisma';
import { describeServerError, errorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import {
  applyImportPlan,
  buildImportPlan,
  crmStateSignature,
  loadDbSnapshot,
  importFingerprint,
  parseImportFiles,
  TIMEZONE_OPTIONS,
} from '@/lib/mapir-import';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * ورود همهٔ انواع حساب از خروجی CSV دیتابیس Map.ir
 * multipart/form-data:
 *   files: چند فایل CSV
 *   mode: preview | apply
 *   timezone: tehran | utc  (برای تاریخ‌هایی که offset ندارند)
 *   supersedeLegacy: true | false
 *   onlyUsedPlans: true | false (پیش‌فرض true: پلن‌های بی‌اشتراک ساخته نمی‌شوند)
 *   retireMissingPlans: true | false (پیش‌فرض false: پلن‌های Map.ir خارج از plans.csv غیرفعال شوند)
 */
export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse('فایل‌ها به‌درستی ارسال نشدند.', ['invalid_multipart'], 400);
  }

  const mode = formData.get('mode') === 'apply' ? 'apply' : 'preview';
  const timezone = TIMEZONE_OPTIONS.includes(formData.get('timezone')) ? formData.get('timezone') : 'tehran';
  const supersedeLegacy = formData.get('supersedeLegacy') !== 'false';
  const onlyUsedPlans = formData.get('onlyUsedPlans') !== 'false';
  const retireMissingPlans = formData.get('retireMissingPlans') === 'true';

  const uploads = formData.getAll('files').filter((f) => f && typeof f === 'object' && 'text' in f);
  if (uploads.length === 0) {
    return errorResponse('هیچ فایلی انتخاب نشده است.', ['no_files'], 400);
  }

  const files = [];
  for (const f of uploads) {
    if (f.size > MAX_FILE_BYTES) {
      return errorResponse(`حجم فایل «${f.name}» بیش از ۵۰ مگابایت است.`, ['file_too_large'], 400);
    }
    files.push({ name: f.name, text: await f.text() });
  }

  try {
    const fingerprint = importFingerprint(files, timezone, supersedeLegacy, onlyUsedPlans, retireMissingPlans);
    if (formData.get('recheck') !== 'true') {
      const last = await prisma.auditLog.findFirst({
        where: { action: 'mapir_import' }, orderBy: { createdAt: 'desc' },
        select: { metadata: true, createdAt: true },
      });
      // فقط وقتی تکراری است که همان فایل‌ها باشد و از آن ورود تا الان چیزی در CRM عوض نشده باشد
      if (
        last?.metadata?.fingerprint === fingerprint &&
        last.metadata.crmState &&
        last.metadata.crmState === (await crmStateSignature(prisma))
      ) {
        return successResponse({ duplicate: true, importedAt: last.createdAt },
          'این فایل‌ها با همین تنظیمات قبلاً ثبت شده‌اند و از آن زمان چیزی در CRM تغییر نکرده است. اطلاعات دوباره وارد نشد.');
      }
    }
    const { parsed, fileErrors, detected } = parseImportFiles(files);
    if (fileErrors.length > 0) {
      return errorResponse('فایل‌های انتخاب‌شده کامل یا درست نیستند.', fileErrors, 400);
    }

    const snapshot = await loadDbSnapshot(prisma);
    const plan = buildImportPlan(parsed, snapshot, { timezone, supersedeLegacy, onlyUsedPlans, retireMissingPlans });

    const payload = {
      mode,
      detected,
      hasChanges: plan.hasChanges,
      summary: plan.summary,
      issues: plan.issues,
      checks: plan.checks,
      options: plan.options,
    };

    if (!plan.hasChanges) {
      return successResponse(payload, 'تغییری برای ثبت وجود ندارد. جزئیات ردیف‌های بررسی‌شده را در ادامه ببینید.');
    }
    if (mode === 'preview') {
      return successResponse(payload, 'پیش‌نمایش آماده است. هنوز چیزی در دیتابیس ثبت نشده است.');
    }

    await applyImportPlan(prisma, plan, {
      adminUserId: auth.adminUser.id,
      ipAddress: request.headers.get('x-forwarded-for') || null,
      userAgent: request.headers.get('user-agent') || null,
      files: detected,
      fingerprint,
    });

    return successResponse(payload, 'اطلاعات Map.ir با موفقیت در CRM ثبت شد.');
  } catch (err) {
    console.error(err);
    return errorResponse(
      mode === 'apply'
        ? 'ورود اطلاعات انجام نشد و هیچ تغییری در دیتابیس ثبت نشد.'
        : 'خطا در ساخت پیش‌نمایش ورود اطلاعات',
      describeServerError(err),
      500
    );
  }
}
