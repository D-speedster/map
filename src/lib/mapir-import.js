/**
 * همگام‌سازی همهٔ انواع حساب و پروژه‌های Map.ir با CRM
 *
 * اصول:
 * - همه‌چیز بر اساس sourceId (شناسه‌ی رکورد در دیتابیس Map.ir) UPSERT می‌شود؛ ورود دوباره تکراری نمی‌سازد.
 * - هیچ رکوردی حذف نمی‌شود. پلن‌های قبلی خارج از فهرست کامل، غیرفعال می‌شوند.
 * - مشتریان قدیمی CRM که sourceId ندارند، از روی کد پروژه به رکورد Map.ir وصل می‌شوند.
 * - تمدید پیوستهٔ همان پلن در اعتبار اشتراک فعال محاسبه می‌شود.
 */
import { createHash, randomUUID } from 'node:crypto';
import { parseCsv } from '@/lib/csv';
import { normalizeAccountType } from '@/lib/account-types';
import { parseSourceDate } from '@/lib/dates';
import { computeDurationDays, parseAmount } from '@/lib/sales-utils';

export const IMPORT_SOURCE = 'mapir';
export { TEHRAN_TZ, parseSourceDate } from '@/lib/dates';
export const TIMEZONE_OPTIONS = ['tehran', 'utc'];
export const SUBSCRIPTION_STATUSES = ['active', 'expired', 'superseded', 'cancelled'];

const IMPORT_VERSION = 3;
const MAX_ISSUES = 200;
const INT32_MAX = 2147483647;

export const FILE_TYPES = {
  customers: { label: 'مشتریان (customers.csv)', required: true, columns: ['source_id', 'name', 'project_code', 'is_archived'] },
  plans: { label: 'پلن‌ها (plans.csv)', required: true, columns: ['source_id', 'plan_name', 'monthly_price_toman'] },
  subscriptions: {
    label: 'اشتراک‌ها (subscriptions.csv)',
    required: true,
    columns: ['source_id', 'customer_source_id', 'source_plan_id', 'start_date', 'end_date', 'status'],
  },
  current_plans: {
    label: 'پلن فعلی (current_plans.csv)',
    required: false,
    columns: ['customer_source_id', 'current_plan_id', 'current_status'],
  },
  scheduled: {
    label: 'اشتراک‌های آینده (scheduled_subscriptions.csv)',
    required: false,
    columns: ['source_id', 'customer_source_id', 'source_plan_id', 'start_date', 'end_date', 'status'],
  },
  validation: { label: 'کنترل (validation.csv)', required: false, columns: ['customers_count', 'subscriptions_count'] },
};

/* ------------------------------------------------------------------ */
/* کمکی‌ها                                                             */
/* ------------------------------------------------------------------ */

function parseBool(raw) {
  const v = String(raw ?? '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 't' || v === 'yes';
}

function parseInt32(raw) {
  const v = String(raw ?? '').trim();
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return Number.isSafeInteger(n) && n <= INT32_MAX ? n : null;
}

function parseMoney(raw) {
  const v = String(raw ?? '').trim().replace(/,/g, '');
  if (!v) return null;
  return parseAmount(v.replace(/\.0+$/, ''));
}

function sameTime(a, b) {
  const ta = a ? new Date(a).getTime() : null;
  const tb = b ? new Date(b).getTime() : null;
  return ta === tb;
}

function sameNumber(a, b) {
  return (a?.toString() ?? null) === (b?.toString() ?? null);
}

function createIssues() {
  const issues = { errors: [], warnings: [], errorCount: 0, warningCount: 0 };
  return {
    issues,
    error(file, row, message) {
      issues.errorCount += 1;
      if (issues.errors.length < MAX_ISSUES) issues.errors.push({ file, row, message });
    },
    warning(file, row, message) {
      issues.warningCount += 1;
      if (issues.warnings.length < MAX_ISSUES) issues.warnings.push({ file, row, message });
    },
  };
}

/* ------------------------------------------------------------------ */
/* تشخیص فایل‌ها                                                        */
/* ------------------------------------------------------------------ */

function detectFileType(name, headers, records) {
  const has = (cols) => cols.every((c) => headers.includes(c));
  const lowerName = String(name || '').toLowerCase();

  if (has(FILE_TYPES.validation.columns)) return 'validation';
  if (has(FILE_TYPES.current_plans.columns)) return 'current_plans';
  if (has(FILE_TYPES.subscriptions.columns)) {
    const allScheduled =
      records.length > 0 && records.every((r) => String(r.status || '').toLowerCase() === 'scheduled');
    return lowerName.includes('scheduled') || allScheduled ? 'scheduled' : 'subscriptions';
  }
  if (has(FILE_TYPES.plans.columns)) return 'plans';
  if (has(FILE_TYPES.customers.columns)) return 'customers';
  return null;
}

/**
 * files: Array<{ name: string, text: string }>
 * خروجی: { parsed: { [type]: { name, headers, records } }, fileErrors: string[], detected: [...] }
 */
export function parseImportFiles(files) {
  const parsed = {};
  const fileErrors = [];
  const detected = [];

  for (const file of files) {
    let csv;
    try {
      csv = parseCsv(file.text);
    } catch {
      fileErrors.push(`فایل «${file.name}» قابل خواندن نیست.`);
      continue;
    }

    const type = detectFileType(file.name, csv.headers, csv.records);
    if (!type) {
      fileErrors.push(
        `نوع فایل «${file.name}» از روی ستون‌هایش تشخیص داده نشد. ستون‌های موجود: ${csv.headers.join('، ') || '—'}`
      );
      continue;
    }
    if (parsed[type]) {
      fileErrors.push(`دو فایل از نوع ${FILE_TYPES[type].label} انتخاب شده است: «${parsed[type].name}» و «${file.name}».`);
      continue;
    }

    parsed[type] = { name: file.name, headers: csv.headers, records: csv.records };
    detected.push({ name: file.name, type, label: FILE_TYPES[type].label, rows: csv.records.length });
  }

  for (const [type, meta] of Object.entries(FILE_TYPES)) {
    if (meta.required && !parsed[type]) {
      fileErrors.push(`فایل ${meta.label} انتخاب نشده است.`);
    }
  }

  return { parsed, fileErrors, detected };
}

/* ------------------------------------------------------------------ */
/* وضعیت فعلی دیتابیس                                                  */
/* ------------------------------------------------------------------ */

// Hash the raw exports in any order. The scheduled filename also affects file detection.
export function importFingerprint(files, timezone, supersedeLegacy, onlyUsedPlans = true, retireMissingPlans = false) {
  const digests = files.map(({ name, text }) => {
    const scheduled = String(name).toLowerCase().includes('scheduled');
    return createHash('sha256').update(scheduled ? 'scheduled:' : 'regular:').update(text).digest('hex');
  }).sort();
  return createHash('sha256').update(JSON.stringify([IMPORT_VERSION, timezone, supersedeLegacy, onlyUsedPlans, retireMissingPlans, digests])).digest('hex');
}

/**
 * خلاصه‌ی وضعیت داده‌های فروش در CRM: تعداد رکوردها و آخرین زمان تغییر.
 * برای تشخیص ورود تکراری: اگر بعد از آخرین ورود چیزی دستی اضافه، حذف یا ویرایش شده باشد، این مقدار عوض می‌شود.
 */
export async function crmStateSignature(db) {
  const [customers, subscriptions, plans, aliases, c, s, p] = await Promise.all([
    db.customer.count(),
    db.subscription.count(),
    db.plan.count(),
    db.planSourceAlias.count(),
    db.customer.aggregate({ _max: { updatedAt: true } }),
    db.subscription.aggregate({ _max: { updatedAt: true } }),
    db.plan.aggregate({ _max: { updatedAt: true } }),
  ]);
  const last = [c, s, p]
    .map((r) => r._max.updatedAt?.getTime() ?? 0)
    .reduce((a, b) => Math.max(a, b), 0);
  return `${customers}:${subscriptions}:${plans}:${aliases}:${last}`;
}

export async function loadDbSnapshot(db) {
  const [customers, plans, sourcedSubs, legacySubs, planAliases] = await Promise.all([
    db.customer.findMany({
      select: { id: true, sourceId: true, sourceUserId: true, accountType: true, name: true, projectCode: true, description: true, isArchived: true },
    }),
    db.plan.findMany({ select: { id: true, sourceId: true, name: true, price: true, isActive: true } }),
    db.subscription.findMany({
      where: { sourceId: { not: null } },
      select: {
        id: true,
        sourceId: true,
        customerId: true,
        planId: true,
        startDate: true,
        endDate: true,
        status: true,
        durationDays: true,
      },
    }),
    db.subscription.findMany({
      where: { sourceId: null, status: { in: ['active', 'expired'] } },
      select: { id: true, customerId: true, status: true },
    }),
    db.planSourceAlias.findMany({ select: { sourceId: true, planId: true } }),
  ]);
  return { customers, plans, sourcedSubs, legacySubs, planAliases };
}

/* ------------------------------------------------------------------ */
/* ساخت برنامه‌ی ورود (بدون نوشتن در دیتابیس)                          */
/* ------------------------------------------------------------------ */

/**
 * options: { timezone: 'tehran'|'utc', supersedeLegacy: boolean, onlyUsedPlans: boolean, retireMissingPlans: boolean }
 * retireMissingPlans (پیش‌فرض خاموش): پلن‌های فعال Map.ir که در plans.csv نیستند غیرفعال شوند.
 * onlyUsedPlans (پیش‌فرض روشن): پلن‌های plans.csv که هیچ اشتراکی در فایل ندارند ساخته نمی‌شوند.
 */
export function buildImportPlan(parsed, snapshot, options = {}) {
  const timezone = options.timezone === 'utc' ? 'utc' : 'tehran';
  const supersedeLegacy = options.supersedeLegacy !== false;
  const onlyUsedPlans = options.onlyUsedPlans !== false;
  const retireMissingPlans = options.retireMissingPlans === true;
  const { issues, error, warning } = createIssues();

  const ops = {
    plansCreate: [],
    plansUpdate: [],
    customersCreate: [],
    customersUpdate: [],
    subsCreate: [],
    subsUpdate: [],
    legacySupersede: [],
    activities: [],
  };

  const summary = {
    plans: { created: 0, updated: 0, linked: 0, unchanged: 0, skipped: 0, fileCount: 0, retired: 0, missingFromFile: 0, missingReferences: 0, removedInCrm: 0, unusedSkipped: 0 },
    customers: { created: 0, updated: 0, linked: 0, unchanged: 0, skipped: 0, archived: 0 },
    subscriptions: { created: 0, updated: 0, unchanged: 0, skipped: 0, renewed: 0, scheduledIgnored: 0, activeConflictsResolved: 0 },
    legacySubscriptionsSuperseded: 0,
  };

  // تغییرات هر مشتری برای ثبت یک فعالیت خلاصه
  const customerLog = new Map();
  const logFor = (customerId) => {
    if (!customerLog.has(customerId)) {
      customerLog.set(customerId, { created: false, linked: false, fields: [], subsCreated: 0, subsUpdated: 0, legacy: 0 });
    }
    return customerLog.get(customerId);
  };

  /* ---------------- پلن‌ها ---------------- */
  const planBySource = new Map(snapshot.plans.filter((p) => p.sourceId).map((p) => [p.sourceId, p]));
  const planNameOwner = new Map(snapshot.plans.map((p) => [p.name, p.id]));
  const claimedPlanIds = new Set([...planBySource.values()].map((p) => p.id));
  const planIdBySource = new Map([...planBySource.entries()].map(([sid, p]) => [sid, p.id]));
  // پلن‌هایی که در «مدیریت پلن‌ها» حذف یا ادغام شده‌اند: دوباره ساخته نمی‌شوند و
  // اشتراک‌هایشان به پلن مقصد (یا بدون پلن) وصل می‌شوند.
  const planAliasBySource = new Map((snapshot.planAliases || []).map((a) => [a.sourceId, a.planId || null]));
  for (const [sid, target] of planAliasBySource) {
    if (!planBySource.has(sid)) planIdBySource.set(sid, target);
  }

  const planRows = parsed.plans?.records || [];
  summary.plans.fileCount = planRows.length;
  const planNameCounts = new Map();
  for (const r of planRows) {
    const n = (r.plan_name || '').trim();
    if (n) planNameCounts.set(n, (planNameCounts.get(n) || 0) + 1);
  }

  const uniquePlanName = (base, sourceId, ownId) => {
    let name = base;
    const owner = planNameOwner.get(name);
    if (owner && owner !== ownId) name = `${base} (#${sourceId})`;
    return name;
  };

  // پلن‌هایی که دست‌کم یک اشتراک در فایل به آن‌ها اشاره می‌کند
  const usedPlanSources = new Set(
    (parsed.subscriptions?.records || []).map((r) => (r.source_plan_id || '').trim()).filter(Boolean)
  );

  const seenPlanSources = new Set();
  planRows.forEach((r, idx) => {
    const rowNo = idx + 2;
    const sourceId = (r.source_id || '').trim();
    if (!sourceId) {
      error('plans', rowNo, 'source_id خالی است.');
      summary.plans.skipped += 1;
      return;
    }
    if (seenPlanSources.has(sourceId)) {
      error('plans', rowNo, `source_id تکراری: ${sourceId}`);
      summary.plans.skipped += 1;
      return;
    }
    seenPlanSources.add(sourceId);

    if (planAliasBySource.has(sourceId) && !planBySource.has(sourceId)) {
      summary.plans.removedInCrm += 1;
      return;
    }

    const rawName = (r.plan_name || '').trim();
    const baseName = rawName
      ? planNameCounts.get(rawName) > 1
        ? `${rawName} (#${sourceId})`
        : rawName
      : `پلن ${sourceId}`;
    const price = parseMoney(r.monthly_price_toman);
    if (price === undefined) warning('plans', rowNo, `قیمت نامعتبر برای پلن ${sourceId}؛ خالی ثبت می‌شود.`);
    const isActive = !parseBool(r.is_disabled);
    const requestPerDay = (r.request_per_day || '').trim();

    let existing = planBySource.get(sourceId);
    let linked = false;
    if (!existing && rawName && planNameCounts.get(rawName) === 1) {
      const candidate = snapshot.plans.find((p) => !p.sourceId && p.name === rawName && !claimedPlanIds.has(p.id));
      if (candidate) {
        existing = candidate;
        linked = true;
      }
    }

    if (!existing && onlyUsedPlans && !usedPlanSources.has(sourceId)) {
      summary.plans.unusedSkipped += 1;
      return;
    }

    if (existing) {
      claimedPlanIds.add(existing.id);
      planIdBySource.set(sourceId, existing.id);
      const name = uniquePlanName(baseName, sourceId, existing.id);
      const data = {};
      if (linked) data.sourceId = sourceId;
      if (existing.name !== name) data.name = name;
      if (price !== undefined && !sameNumber(existing.price, price)) data.price = price;
      if (existing.isActive !== isActive) data.isActive = isActive;

      if (Object.keys(data).length > 0) {
        if (data.name) {
          planNameOwner.delete(existing.name);
          planNameOwner.set(data.name, existing.id);
        }
        ops.plansUpdate.push({ id: existing.id, data });
        if (linked) summary.plans.linked += 1;
        else summary.plans.updated += 1;
      } else {
        summary.plans.unchanged += 1;
      }
    } else {
      const id = randomUUID();
      const name = uniquePlanName(baseName, sourceId, id);
      planNameOwner.set(name, id);
      planIdBySource.set(sourceId, id);
      ops.plansCreate.push({
        id,
        sourceId,
        name,
        price: price === undefined ? null : price,
        isActive,
        description: requestPerDay ? `سقف درخواست روزانه: ${requestPerDay}` : null,
      });
      summary.plans.created += 1;
    }
  });

  /* ---------------- مشتریان ---------------- */
  const customerBySource = new Map(snapshot.customers.filter((c) => c.sourceId).map((c) => [c.sourceId, c]));
  const legacyByCode = new Map();
  for (const c of snapshot.customers) {
    if (c.sourceId || c.projectCode === null || c.projectCode === undefined) continue;
    if (!legacyByCode.has(c.projectCode)) legacyByCode.set(c.projectCode, []);
    legacyByCode.get(c.projectCode).push(c);
  }
  const customerIdBySource = new Map([...customerBySource.entries()].map(([sid, c]) => [sid, c.id]));
  const linkedLegacyCustomerIds = new Set();
  const seenCustomerSources = new Set();

  const projectOwners = new Set();
  const customerRows = parsed.customers?.records || [];
  if (parsed.customers?.headers?.includes('user_source_id')) {
    summary.customers.uniqueUsers = new Set(customerRows.map(r => r.user_source_id).filter(Boolean)).size;
    summary.customers.withoutProject = customerRows.filter(r => !r.project_code).length;
  }
  if (parsed.customers?.headers && !parsed.customers.headers.includes('account_type')) {
    warning('customers', null, 'ستون account_type موجود نیست. نوع حساب قبلی حفظ می‌شود و پوشش همهٔ انواع حساب قابل تأیید نیست.');
  }
  customerRows.forEach((r, idx) => {
    const rowNo = idx + 2;
    const sourceId = (r.source_id || '').trim();
    const name = (r.name || '').trim();
    if (!sourceId) {
      error('customers', rowNo, 'source_id خالی است.');
      summary.customers.skipped += 1;
      return;
    }
    if (seenCustomerSources.has(sourceId)) {
      error('customers', rowNo, `source_id تکراری: ${sourceId}`);
      summary.customers.skipped += 1;
      return;
    }
    seenCustomerSources.add(sourceId);
    if (!name) {
      error('customers', rowNo, `نام مشتری ${sourceId} خالی است.`);
      summary.customers.skipped += 1;
      return;
    }

    const rawCode = (r.project_code || '').trim();
    const projectCode = parseInt32(rawCode);
    if (rawCode && projectCode === null) {
      warning('customers', rowNo, `کد پروژه «${rawCode}» عدد صحیح معتبر نیست؛ خالی ثبت می‌شود.`);
    }
    const description = (r.description || '').trim() || null;
    const accountType = normalizeAccountType(r.account_type);
    const sourceUserId = r.user_source_id?.trim() || null;
    if (sourceUserId && projectCode !== null) projectOwners.add(sourceUserId);
    const isArchived = parseBool(r.is_archived);
    if (isArchived) summary.customers.archived += 1;
    const createdAt = parseSourceDate(r.created_at, timezone);
    if (createdAt === undefined) warning('customers', rowNo, `تاریخ ایجاد نامعتبر: ${r.created_at}`);

    let existing = customerBySource.get(sourceId);
    let linked = false;
    if (!existing && projectCode !== null) {
      const candidates = (legacyByCode.get(projectCode) || []).filter((c) => !linkedLegacyCustomerIds.has(c.id));
      if (candidates.length === 1) {
        existing = candidates[0];
        linked = true;
      } else if (candidates.length > 1) {
        warning(
          'customers',
          rowNo,
          `${candidates.length} مشتری قدیمی با کد پروژه ${projectCode} در CRM هست؛ به هیچ‌کدام وصل نشد و مشتری جدید ساخته می‌شود.`
        );
      }
    }

    if (existing) {
      customerIdBySource.set(sourceId, existing.id);
      const data = {};
      const changed = [];
      // Older exports have neither column and must not erase known values.
      if (Object.hasOwn(r, 'account_type') && (existing.accountType ?? null) !== accountType) {
        data.accountType = accountType;
        changed.push('نوع حساب');
      }
      if (Object.hasOwn(r, 'user_source_id') && (existing.sourceUserId ?? null) !== sourceUserId) {
        data.sourceUserId = sourceUserId;
        changed.push('شناسهٔ کاربر');
      }
      if (linked) {
        data.sourceId = sourceId;
        data.source = IMPORT_SOURCE;
        linkedLegacyCustomerIds.add(existing.id);
      }
      if (existing.name !== name) {
        data.name = name;
        changed.push('نام');
      }
      if (existing.projectCode !== projectCode) {
        data.projectCode = projectCode;
        changed.push('کد پروژه');
      }
      if (existing.isArchived !== isArchived) {
        data.isArchived = isArchived;
        changed.push(isArchived ? 'بایگانی شد' : 'از بایگانی خارج شد');
      }
      if (!existing.description && description) {
        data.description = description;
        changed.push('توضیحات');
      }

      if (Object.keys(data).length > 0) {
        ops.customersUpdate.push({ id: existing.id, data });
        const log = logFor(existing.id);
        log.linked = linked;
        log.fields = changed;
        if (linked) summary.customers.linked += 1;
        else summary.customers.updated += 1;
      } else {
        summary.customers.unchanged += 1;
      }
    } else {
      const id = randomUUID();
      customerIdBySource.set(sourceId, id);
      const data = { id, sourceId, sourceUserId, accountType, name, projectCode, description, isArchived, source: IMPORT_SOURCE };
      if (createdAt) data.createdAt = createdAt;
      ops.customersCreate.push(data);
      logFor(id).created = true;
      summary.customers.created += 1;
    }
  });

  // Keep the history of the old user-only row when the first project arrives.
  for (const ownerId of projectOwners) {
    const prior = customerBySource.get('user:' + ownerId);
    if (!prior || prior.isArchived || prior.projectCode != null || prior.sourceUserId !== ownerId ||
        seenCustomerSources.has(prior.sourceId)) continue;
    ops.customersUpdate.push({ id: prior.id, data: { isArchived: true } });
    logFor(prior.id).fields.push('پروندهٔ بدون پروژه پس از ایجاد پروژه بایگانی شد');
    summary.customers.updated++;
  }

  /* ---------------- اشتراک‌ها ---------------- */
  // پلن‌های فعال Map.ir که در plans.csv نیستند. فقط با گزینه‌ی retireMissingPlans غیرفعال می‌شوند،
  // تا یک خروجی ناقص پلن‌ها را بی‌صدا غیرفعال نکند. پلن‌های دستی و مقصدهای ادغام مستثنا هستند.
  const protectedPlans = new Set(planAliasBySource.values());
  if (seenPlanSources.size && !summary.plans.skipped) {
    const missing = snapshot.plans.filter(
      (p) => p.sourceId && p.isActive && !seenPlanSources.has(p.sourceId) && !protectedPlans.has(p.id)
    );
    summary.plans.missingFromFile = missing.length;
    if (retireMissingPlans) {
      for (const p of missing) {
        ops.plansUpdate.push({ id: p.id, data: { isActive: false } });
        summary.plans.retired += 1;
      }
    } else if (missing.length) {
      const names = missing.slice(0, 10).map((p) => p.name).join('، ');
      warning('plans', null, `${missing.length} پلن فعال Map.ir در plans.csv نیست و دست نخورد: ${names}${missing.length > 10 ? '، …' : ''}`);
    }
  }

  const subBySource = new Map(snapshot.sourcedSubs.map((s) => [s.sourceId, s]));
  const seenSubSources = new Set();
  const customersWithImportedSubs = new Set();
  const missingPlanRefs = new Map();
  const acceptedActivePlans = new Map(); // customer source id → source plan ids of accepted active subscriptions
  const accepted = [];
  const scheduled = [];

  (parsed.subscriptions?.records || []).forEach((r, idx) => {
    const rowNo = idx + 2;
    const sourceId = (r.source_id || '').trim();
    if (!sourceId) {
      error('subscriptions', rowNo, 'source_id خالی است.');
      summary.subscriptions.skipped += 1;
      return;
    }
    if (seenSubSources.has(sourceId)) {
      error('subscriptions', rowNo, `source_id تکراری: ${sourceId}`);
      summary.subscriptions.skipped += 1;
      return;
    }
    seenSubSources.add(sourceId);

    const status = (r.status || '').trim().toLowerCase();
    if (status === 'scheduled') {
      scheduled.push({ row: r, rowNo, file: 'subscriptions' });
      return;
    }
    if (!SUBSCRIPTION_STATUSES.includes(status)) {
      error('subscriptions', rowNo, `وضعیت نامعتبر «${r.status}» برای اشتراک ${sourceId}.`);
      summary.subscriptions.skipped += 1;
      return;
    }

    const customerSourceId = (r.customer_source_id || '').trim();
    const customerId = customerIdBySource.get(customerSourceId);
    if (!customerId) {
      error('subscriptions', rowNo, `مشتری ${customerSourceId || '—'} برای اشتراک ${sourceId} در فایل مشتریان نیست.`);
      summary.subscriptions.skipped += 1;
      return;
    }

    const startDate = parseSourceDate(r.start_date, timezone);
    const endDate = parseSourceDate(r.end_date, timezone);
    if (startDate === undefined || endDate === undefined) {
      error('subscriptions', rowNo, `تاریخ نامعتبر در اشتراک ${sourceId}: ${r.start_date} تا ${r.end_date}`);
      summary.subscriptions.skipped += 1;
      return;
    }

    const planSourceId = (r.source_plan_id || '').trim();
    const unresolved = planSourceId && !planIdBySource.has(planSourceId);
    // Keep an existing historical association, but never invent a catalog entry.
    const planId = unresolved
      ? subBySource.get(sourceId)?.planId ?? null
      : planIdBySource.get(planSourceId) ?? null;
    if (unresolved) missingPlanRefs.set(planSourceId, r.plan_name || 'بدون نام');

    if (startDate && endDate && endDate < startDate) {
      warning('subscriptions', rowNo, `در اشتراک ${sourceId} تاریخ پایان قبل از تاریخ شروع است؛ همان‌طور ثبت می‌شود.`);
    }
    const durationDays = computeDurationDays(startDate, endDate);
    customersWithImportedSubs.add(customerId);
    accepted.push({ rowNo, sourceId, customerId, customerSourceId, planId: planId || null, planSourceId, status, startDate, endDate, durationDays });
  });

  summary.plans.missingReferences = missingPlanRefs.size;
  for (const [sid, name] of missingPlanRefs) {
    warning('subscriptions', null, `پلن ${sid} «${name}» در plans.csv نیست. اشتراک جدید بدون پلن ثبت و ارتباط قبلی حفظ می‌شود.`);
  }

  for (const [idx, row] of (parsed.scheduled?.records || []).entries()) {
    scheduled.push({ row, rowNo: idx + 2, file: 'scheduled' });
  }

  // CRM برای هر مشتری فقط یک اشتراک «فعال» می‌پذیرد (ایندکس Subscription_one_active_per_customer_idx).
  // اگر Map.ir برای یک مشتری چند دوره‌ی فعال داشته باشد، یکی فعال می‌ماند و بقیه «جایگزین‌شده» ثبت می‌شوند:
  // اول دوره‌ای که پلنش با پلن فعلی (current_plans.csv) یکی است، بعد جدیدترین تاریخ شروع، بعد دیرترین پایان.
  const currentPlanByCustomer = new Map(
    (parsed.current_plans?.records || []).map((r) => [(r.customer_source_id || '').trim(), (r.current_plan_id || '').trim()])
  );
  const activeByCustomer = new Map();
  for (const a of accepted) {
    if (a.status !== 'active') continue;
    if (!activeByCustomer.has(a.customerId)) activeByCustomer.set(a.customerId, []);
    activeByCustomer.get(a.customerId).push(a);
  }
  const time = (d) => (d ? d.getTime() : -Infinity);
  for (const list of activeByCustomer.values()) {
    if (list.length < 2) continue;
    const currentPlan = currentPlanByCustomer.get(list[0].customerSourceId);
    list.sort((x, y) => {
      const mx = currentPlan && x.planSourceId === currentPlan ? 1 : 0;
      const my = currentPlan && y.planSourceId === currentPlan ? 1 : 0;
      if (mx !== my) return my - mx;
      if (time(y.startDate) !== time(x.startDate)) return time(y.startDate) - time(x.startDate);
      if (time(y.endDate) !== time(x.endDate)) return time(y.endDate) - time(x.endDate);
      return Number(y.sourceId) - Number(x.sourceId);
    });
    const [winner, ...rest] = list;
    for (const r of rest) r.status = 'superseded';
    summary.subscriptions.activeConflictsResolved += rest.length;
    warning(
      'subscriptions',
      winner.rowNo,
      `مشتری ${winner.customerSourceId} در Map.ir ${list.length} دوره‌ی فعال هم‌زمان دارد؛ اشتراک ${winner.sourceId} فعال ماند و ${rest
        .map((r) => r.sourceId)
        .join('، ')} «جایگزین‌شده» ثبت شد.`
    );
  }

  applyRenewals(accepted, scheduled, timezone, summary.subscriptions, warning);

  const customersWithActive = new Set();
  for (const a of accepted) {
    if (a.status === 'active') {
      customersWithActive.add(a.customerId);
      if (!acceptedActivePlans.has(a.customerSourceId)) acceptedActivePlans.set(a.customerSourceId, []);
      acceptedActivePlans.get(a.customerSourceId).push(a.planSourceId);
    }
  }

  for (const a of accepted) {
    const existing = subBySource.get(a.sourceId);
    if (existing) {
      const data = {};
      if (existing.customerId !== a.customerId) data.customerId = a.customerId;
      if ((existing.planId || null) !== a.planId) data.planId = a.planId;
      if (!sameTime(existing.startDate, a.startDate)) data.startDate = a.startDate;
      // A partial export without the schedule must not undo an existing renewal.
      if (!parsed.scheduled && !scheduled.length && a.status === 'active' && existing.status === 'active' &&
          existing.customerId === a.customerId && existing.planId === a.planId && sameTime(existing.startDate, a.startDate) &&
          a.endDate && existing.endDate > a.endDate) {
        warning('subscriptions', a.rowNo, `برای مشتری ${a.customerSourceId} تاریخ پایان کوتاه‌تر است. بدون فایل دوره‌های آینده، اعتبار قبلی حفظ شد.`);
        a.endDate = existing.endDate;
        a.durationDays = existing.durationDays;
      }
      if (!sameTime(existing.endDate, a.endDate)) data.endDate = a.endDate;
      if (existing.status !== a.status) data.status = a.status;
      if ((existing.durationDays ?? null) !== a.durationDays) data.durationDays = a.durationDays;

      if (Object.keys(data).length > 0) {
        ops.subsUpdate.push({ id: existing.id, data });
        logFor(a.customerId).subsUpdated += 1;
        summary.subscriptions.updated += 1;
      } else {
        summary.subscriptions.unchanged += 1;
      }
    } else {
      ops.subsCreate.push({
        id: randomUUID(),
        sourceId: a.sourceId,
        customerId: a.customerId,
        planId: a.planId,
        status: a.status,
        startDate: a.startDate,
        endDate: a.endDate,
        durationDays: a.durationDays,
      });
      logFor(a.customerId).subsCreated += 1;
      summary.subscriptions.created += 1;
    }
  }

  // اشتراک‌هایی که قبلاً از Map.ir آمده‌اند ولی در ردیف‌های معتبر نیستند و هنوز فعال‌اند،
  // اگر مشتری حالا اشتراک فعال دیگری می‌گیرد باید غیرفعال شوند.
  const acceptedSubSources = new Set(accepted.map((sub) => sub.sourceId));
  for (const sub of snapshot.sourcedSubs) {
    if (acceptedSubSources.has(sub.sourceId) || sub.status !== 'active' || !customersWithActive.has(sub.customerId)) continue;
    ops.subsUpdate.push({ id: sub.id, data: { status: 'superseded' } });
    logFor(sub.customerId).subsUpdated += 1;
    summary.subscriptions.updated += 1;
    warning('subscriptions', null, `اشتراک ${sub.sourceId} در ردیف‌های معتبر Map.ir نیست؛ «جایگزین‌شده» ثبت می‌شود.`);
  }

  /* ---------------- اشتراک‌های بدون شناسه‌ی Map.ir ---------------- */
  // - اگر مشتری از Map.ir اشتراک فعال می‌گیرد، اشتراک فعالِ قبلی‌اش (قدیمی یا دستی) باید «جایگزین‌شده» شود.
  // - اگر گزینه‌ی supersedeLegacy روشن باشد، همه‌ی اشتراک‌های قدیمیِ مشتریانِ تازه‌وصل‌شده هم «جایگزین‌شده» می‌شوند.
  for (const sub of snapshot.legacySubs) {
    const forced = sub.status === 'active' && customersWithActive.has(sub.customerId);
    const optional =
      supersedeLegacy && linkedLegacyCustomerIds.has(sub.customerId) && customersWithImportedSubs.has(sub.customerId);
    if (!forced && !optional) continue;
    ops.legacySupersede.push(sub.id);
    logFor(sub.customerId).legacy += 1;
    if (forced && !linkedLegacyCustomerIds.has(sub.customerId)) {
      warning('subscriptions', null, 'یک اشتراک فعالِ ثبت‌شده در CRM جای خود را به اشتراک فعال Map.ir داد و «جایگزین‌شده» شد.');
    }
  }
  summary.legacySubscriptionsSuperseded = ops.legacySupersede.length;

  /* ---------------- فعالیت‌ها ---------------- */
  for (const [customerId, log] of customerLog) {
    const parts = [];
    if (log.created) parts.push('مشتری از Map.ir وارد شد');
    if (log.linked) parts.push('مشتری قدیمی از روی کد پروژه به Map.ir وصل شد');
    if (log.fields.length) parts.push(`تغییر: ${log.fields.join('، ')}`);
    if (log.subsCreated) parts.push(`${log.subsCreated} اشتراک جدید`);
    if (log.subsUpdated) parts.push(`${log.subsUpdated} اشتراک به‌روز شد`);
    if (log.legacy) parts.push(`${log.legacy} اشتراک قدیمی «جایگزین‌شده» شد`);
    if (!parts.length) continue;
    ops.activities.push({
      customerId,
      action: 'mapir_sync',
      description: `همگام‌سازی با Map.ir: ${parts.join('؛ ')}.`,
      metadata: {
        created: log.created,
        linked: log.linked,
        fields: log.fields,
        subscriptionsCreated: log.subsCreated,
        subscriptionsUpdated: log.subsUpdated,
        legacySuperseded: log.legacy,
      },
    });
  }

  /* ---------------- کنترل‌ها ---------------- */
  const checks = buildChecks(parsed, snapshot, {
    seenCustomerSources,
    linkedLegacyCustomerIds,
    acceptedActivePlans,
  });

  const hasChanges = Object.values(ops).some((rows) => rows.length > 0);
  return { ops, hasChanges, summary, issues, checks, options: { timezone, supersedeLegacy, onlyUsedPlans, retireMissingPlans } };
}

// Only extend the winning active period. A future plan change or a gap is not a renewal.
function applyRenewals(accepted, scheduled, timezone, stats, warning) {
  const active = new Map(accepted.filter(a => a.status === 'active').map(a => [a.customerSourceId, a]));
  const periods = new Map();
  stats.scheduledIgnored = scheduled.length;
  for (const { row, rowNo, file } of scheduled) {
    const id = row.customer_source_id?.trim();
    const sub = active.get(id);
    const start = parseSourceDate(row.start_date, timezone);
    const end = parseSourceDate(row.end_date, timezone);
    if (!start || !end || end <= start) {
      warning(file, rowNo, `تمدید مشتری ${id} تاریخ نامعتبر دارد یا پایان آن بعد از شروع نیست و اعمال نشد.`);
      continue;
    }
    if (!sub?.planSourceId || row.status?.trim().toLowerCase() !== 'scheduled' || !row.source_id?.trim()) continue;
    if (row.source_plan_id?.trim() !== sub.planSourceId) {
      warning(file, rowNo, `پلن آیندهٔ مشتری ${id} با پلن فعال متفاوت است. اعتبار پلن فعلی تغییر نکرد.`);
      continue;
    }
    if (!periods.has(id)) periods.set(id, []);
    periods.get(id).push({ start, end });
  }

  for (const [id, rows] of periods) {
    const sub = active.get(id);
    if (!sub.endDate || !sub.startDate || sub.endDate <= sub.startDate || !sub.planSourceId) continue;
    let end = sub.endDate;
    let linked = 0;
    for (const period of rows.sort((a, b) => a.start - b.start)) {
      if (period.start.getTime() !== end.getTime()) continue;
      end = period.end;
      linked++;
    }
    if (end > sub.endDate) {
      sub.endDate = end;
      sub.durationDays = computeDurationDays(sub.startDate, end);
      stats.renewed++;
      stats.scheduledIgnored -= linked;
    }
  }
}

function buildChecks(parsed, snapshot, ctx) {
  const checks = {};

  // مشتریانی که در CRM هستند ولی در خروجی نیامده‌اند
  const notInExport = snapshot.customers.filter((c) => c.sourceId && !ctx.seenCustomerSources.has(c.sourceId));
  checks.missingFromExport = {
    count: notInExport.length,
    samples: notInExport.slice(0, 30).map((c) => ({ id: c.id, name: c.name, sourceId: c.sourceId })),
  };

  // مشتریان CRM بدون sourceId که به هیچ رکورد Map.ir وصل نشدند
  const unmatched = snapshot.customers.filter((c) => !c.sourceId && !ctx.linkedLegacyCustomerIds.has(c.id));
  checks.unmatchedLegacy = {
    count: unmatched.length,
    samples: unmatched.slice(0, 30).map((c) => ({ id: c.id, name: c.name, projectCode: c.projectCode })),
  };

  // مقایسه با پلن فعلی ثبت‌شده در Map.ir
  if (parsed.current_plans) {
    // فقط اشتراک‌هایی که واقعاً وارد CRM می‌شوند
    const activeBySourceCustomer = ctx.acceptedActivePlans;

    const mismatches = [];
    let checked = 0;
    for (const r of parsed.current_plans.records) {
      checked += 1;
      const cid = (r.customer_source_id || '').trim();
      const status = (r.current_status || '').trim().toLowerCase();
      const planId = (r.current_plan_id || '').trim();
      const activePlans = activeBySourceCustomer.get(cid) || [];
      let reason = null;
      if (status === 'active' && !activePlans.includes(planId)) {
        reason = activePlans.length
          ? `پلن فعلی در Map.ir ${planId} است ولی اشتراک فعال با پلن ${activePlans.join('، ')} ثبت شده`
          : `در Map.ir فعال است ولی اشتراک فعالی با پلن ${planId || '—'} پیدا نشد`;
      } else if (status !== 'active' && activePlans.length) {
        reason = `در Map.ir «${status || '—'}» است ولی اشتراک فعال دارد`;
      }
      if (reason) {
        mismatches.push({ customerSourceId: cid, name: r.customer_name || '', reason });
      }
    }
    checks.currentPlans = { checked, mismatchCount: mismatches.length, samples: mismatches.slice(0, 50) };
  }

  // مقایسه با validation.csv
  if (parsed.validation && parsed.validation.records[0]) {
    const v = parsed.validation.records[0];
    const customers = parsed.customers?.records || [];
    const subs = parsed.subscriptions?.records || [];
    const rows = [
      ['تعداد مشتریان', v.customers_count, customers.length],
      ['کاربران یکتا', v.users_count, new Set(customers.map(r => r.user_source_id).filter(Boolean)).size],
      ['تعداد پروژه‌ها', v.projects_count, customers.filter(r => r.project_code).length],
      ['کاربران بدون پروژه', v.users_without_projects, customers.filter(r => !r.project_code).length],
      ['مشتریان بایگانی‌شده', v.archived_customers_count, customers.filter((r) => parseBool(r.is_archived)).length],
      ['پلن‌های خروجی', v.exported_plans_count ?? v.plans_count, parsed.plans?.records.length ?? null],
      ['تعداد اشتراک‌ها', v.subscriptions_count, subs.length],
      ['اشتراک‌های آینده', v.scheduled_subscriptions_count, parsed.scheduled ? parsed.scheduled.records.length : null],
    ]
      .filter(([, expected]) => expected !== undefined && expected !== '')
      .map(([label, expected, actual]) => ({
        label,
        expected: Number(expected),
        actual,
        ok: actual === null ? null : Number(expected) === actual,
      }));
    checks.validation = {
      extractionTime: v.extraction_time || null,
      dbTimezone: v.db_session_timezone || null,
      rows,
      clientsWithoutMatchingActivePeriod: v.clients_without_matching_active_period ?? null,
      missingPlanDefinitions: v.missing_plan_definitions ?? null,
    };
  }

  return checks;
}

/* ------------------------------------------------------------------ */
/* اجرای برنامه در دیتابیس                                             */
/* ------------------------------------------------------------------ */

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export async function applyImportPlan(prisma, plan, { adminUserId, ipAddress, userAgent, files, fingerprint } = {}) {
  if (!plan.hasChanges) return;
  const { ops } = plan;

  await prisma.$transaction(
    async (tx) => {
      for (const u of ops.plansUpdate) {
        await tx.plan.update({ where: { id: u.id }, data: u.data });
      }
      for (const part of chunk(ops.plansCreate, 500)) {
        await tx.plan.createMany({ data: part });
      }

      for (const part of chunk(ops.customersCreate, 500)) {
        await tx.customer.createMany({ data: part });
      }
      for (const u of ops.customersUpdate) {
        await tx.customer.update({ where: { id: u.id }, data: u.data });
      }

      // ترتیب مهم است: هر مشتری فقط یک اشتراک فعال می‌تواند داشته باشد،
      // پس اول اشتراک‌هایی که از حالت فعال خارج می‌شوند، بعد اشتراک‌های جدید، و در آخر آن‌هایی که فعال می‌شوند.
      const deactivating = ops.subsUpdate.filter((u) => u.data.status && u.data.status !== 'active');
      const otherUpdates = ops.subsUpdate.filter((u) => !(u.data.status && u.data.status !== 'active'));

      for (const u of deactivating) {
        await tx.subscription.update({ where: { id: u.id }, data: u.data });
      }
      for (const part of chunk(ops.legacySupersede, 500)) {
        await tx.subscription.updateMany({ where: { id: { in: part } }, data: { status: 'superseded' } });
      }
      for (const part of chunk(ops.subsCreate, 500)) {
        await tx.subscription.createMany({
          data: part.map((s) => ({ ...s, createdById: adminUserId || null })),
        });
      }
      for (const u of otherUpdates) {
        await tx.subscription.update({ where: { id: u.id }, data: u.data });
      }

      for (const part of chunk(ops.activities, 500)) {
        await tx.customerActivity.createMany({
          data: part.map((a) => ({ ...a, performedById: adminUserId || null })),
        });
      }

      await tx.auditLog.create({
        data: {
          action: 'mapir_import',
          entityType: 'Customer',
          adminUserId: adminUserId || null,
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
          metadata: {
            files: files || [],
            fingerprint: fingerprint || null,
            crmState: await crmStateSignature(tx),
            options: plan.options,
            summary: plan.summary,
            errorCount: plan.issues.errorCount,
            warningCount: plan.issues.warningCount,
          },
        },
      });
    },
    { timeout: 5 * 60 * 1000, maxWait: 20 * 1000 }
  );
}
