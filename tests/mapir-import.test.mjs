import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../src/lib/csv.js';
import { importFingerprint, buildImportPlan, parseImportFiles, parseSourceDate } from '../src/lib/mapir-import.js';

const CUSTOMERS = `﻿source_id,name,project_code,description,created_at,is_archived
101,"شرکت نمونه، الف",101,شرکت الف,2024-01-10 09:00:00+03:30,0
102,شرکت ب,102,,2024-02-01 10:00:00,1
103,شرکت ج,103,,2024-03-01 10:00:00,0
`;

const PLANS = `source_id,plan_name,monthly_price_toman,request_per_day,is_disabled
1,حرفه‌ای,1500000.00,10000,false
2,پایه,500000,1000,false
3,پایه,700000,2000,true
`;

const SUBS = `source_id,customer_source_id,source_plan_id,plan_name,start_date,end_date,status,notes
5001,101,1,حرفه‌ای,2024-01-10 09:00:00,2025-01-10 09:00:00,expired,
5002,101,1,حرفه‌ای,2025-01-10 09:00:00,2027-01-10 09:00:00,active,
5003,102,2,پایه,2024-02-01 10:00:00,2024-03-01 10:00:00,expired,
5004,999,2,پایه,2024-02-01 10:00:00,2024-03-01 10:00:00,expired,
5005,103,9,ویژه,2024-02-01 10:00:00,2024-02-31 10:00:00,active,
`;

const CURRENT = `customer_source_id,customer_name,current_plan_id,current_plan_name,current_start_date,current_end_date,current_status
101,شرکت الف,1,حرفه‌ای,,,active
102,شرکت ب,2,پایه,,,disabled
103,شرکت ج,9,ویژه,,,active
`;

const SCHEDULED = `source_id,customer_source_id,source_plan_id,plan_name,start_date,end_date,status,notes
6001,101,1,حرفه‌ای,2027-01-10 09:00:00,2028-01-10 09:00:00,scheduled,
`;

const emptySnapshot = () => ({ customers: [], plans: [], sourcedSubs: [], legacySubs: [] });

test('ورود همه انواع حساب، چند پروژه برای یک کاربر و کاربر بدون پروژه', () => {
  const parsed = parseImportFiles([
    { name: 'customers.csv', text: `source_id,user_source_id,account_type,name,project_code,is_archived
1,50,legal,a,1,0
2,51,natural,b,2,0
3,51,natural,c,3,0
4,52,Partner,d,4,0
user:4,4,,e,,0` },
    { name: 'plans.csv', text: PLANS },
    { name: 'subscriptions.csv', text: SUBS.split('\n')[0] },
  ]);
  assert.deepEqual(parsed.fileErrors, []);
  const first = buildImportPlan(parsed.parsed, emptySnapshot());
  const customers = first.ops.customersCreate;
  assert.equal(first.summary.customers.uniqueUsers, 4);
  assert.equal(first.summary.customers.withoutProject, 1);
  assert.deepEqual(customers.map(c => c.accountType), ['legal', 'natural', 'natural', 'partner', null]);
  assert.equal(customers[4].projectCode, null);
  const snapshot = { ...emptySnapshot(), customers };
  assert.equal(buildImportPlan(parsed.parsed, snapshot).summary.customers.unchanged, 5);
  const rows = parsed.parsed.customers.records;
  rows.pop();
  rows[3].user_source_id = '4';
  rows[3].account_type = 'new_type';
  const updates = buildImportPlan(parsed.parsed, snapshot).ops.customersUpdate;
  assert.equal(updates.find(u => u.id === customers[3].id).data.accountType, 'new_type');
  assert.equal(updates.find(u => u.id === customers[4].id).data.isArchived, true);
  delete rows[0].account_type;
  delete rows[0].user_source_id;
  assert.ok(!buildImportPlan(parsed.parsed, snapshot).ops.customersUpdate.some(u => u.id === customers[0].id));
});

function files(extra = []) {
  return parseImportFiles([
    { name: 'customers.csv', text: CUSTOMERS },
    { name: 'plans.csv', text: PLANS },
    { name: 'subscriptions.csv', text: SUBS },
    ...extra,
  ]);
}

test('CSV با کوتیشن، کامای داخل فیلد و BOM درست خوانده می‌شود', () => {
  const { headers, records } = parseCsv(CUSTOMERS);
  assert.equal(headers[0], 'source_id');
  assert.equal(records.length, 3);
  assert.equal(records[0].name, 'شرکت نمونه، الف');
  const quoted = parseCsv('a,b\n"x ""y""","line1\nline2"\n');
  assert.equal(quoted.records[0].a, 'x "y"');
  assert.equal(quoted.records[0].b, 'line1\nline2');
});

test('تاریخ‌ها: offset صریح، تهران (با ساعت تابستانی قدیم) و UTC', () => {
  assert.equal(parseSourceDate('2024-06-01 12:00:00+03:30').toISOString(), '2024-06-01T08:30:00.000Z');
  assert.equal(parseSourceDate('2024-06-01 12:00:00+00').toISOString(), '2024-06-01T12:00:00.000Z');
  assert.equal(parseSourceDate('2024-06-01 12:00:00.123456Z').toISOString(), '2024-06-01T12:00:00.123Z');
  // ایران از ۱۴۰۱ ساعت تابستانی ندارد
  assert.equal(parseSourceDate('2024-06-01 12:00:00', 'tehran').toISOString(), '2024-06-01T08:30:00.000Z');
  // در خرداد ۱۳۹۹ ساعت تابستانی (+04:30) برقرار بود
  assert.equal(parseSourceDate('2020-06-01 12:00:00', 'tehran').toISOString(), '2020-06-01T07:30:00.000Z');
  assert.equal(parseSourceDate('2024-06-01 12:00:00', 'utc').toISOString(), '2024-06-01T12:00:00.000Z');
  assert.equal(parseSourceDate(''), null);
  assert.equal(parseSourceDate('2024-02-31 10:00:00'), undefined);
  assert.equal(parseSourceDate('نامعتبر'), undefined);
});

test('فایل‌ها از روی ستون‌ها تشخیص داده می‌شوند و نبودِ فایل الزامی گزارش می‌شود', () => {
  const ok = files([
    { name: 'x.csv', text: CURRENT },
    { name: 'scheduled_subscriptions.csv', text: SCHEDULED },
  ]);
  assert.deepEqual(ok.fileErrors, []);
  assert.deepEqual(
    ok.detected.map((d) => d.type).sort(),
    ['current_plans', 'customers', 'plans', 'scheduled', 'subscriptions']
  );

  const missing = parseImportFiles([{ name: 'customers.csv', text: CUSTOMERS }]);
  assert.equal(missing.fileErrors.length, 2);

  const unknown = parseImportFiles([{ name: 'foo.csv', text: 'a,b\n1,2\n' }]);
  assert.ok(unknown.fileErrors.some((e) => e.includes('تشخیص داده نشد')));
});

test('ورود اول روی CRM خالی: ساخت مشتری، پلن و اشتراک و گزارش ردیف‌های مشکل‌دار', () => {
  const { parsed } = files([{ name: 'scheduled_subscriptions.csv', text: SCHEDULED }]);
  const plan = buildImportPlan(parsed, emptySnapshot(), { timezone: 'tehran', onlyUsedPlans: false });

  assert.equal(plan.summary.customers.created, 3);
  assert.equal(plan.summary.customers.archived, 1);
  assert.equal(plan.ops.customersCreate.find((c) => c.sourceId === '102').isArchived, true);
  assert.equal(plan.ops.customersCreate[0].createdAt.toISOString(), '2024-01-10T05:30:00.000Z');

  // نام تکراری پلن در مبدأ با شناسه از هم جدا می‌شود
  const planNames = plan.ops.plansCreate.map((p) => p.name).sort();
  assert.ok(planNames.includes('پایه (#2)'));
  assert.ok(planNames.includes('پایه (#3)'));
  assert.equal(plan.ops.plansCreate.find((p) => p.sourceId === '1').price, 1500000);
  assert.equal(plan.ops.plansCreate.find((p) => p.sourceId === '3').isActive, false);

  // 5004: مشتری ناموجود ، 5005: تاریخ نامعتبر
  assert.equal(plan.summary.subscriptions.created, 3);
  assert.equal(plan.summary.subscriptions.skipped, 2);
  assert.equal(plan.summary.subscriptions.scheduledIgnored, 0);
  assert.equal(plan.summary.subscriptions.renewed, 1);
  assert.equal(plan.issues.errorCount, 2);

  // پلن 9 فقط در ردیفِ ردشده (تاریخ نامعتبر) آمده، پس ساخته نمی‌شود
  assert.equal(plan.summary.plans.missingReferences, 0);
  assert.ok(!plan.ops.plansCreate.some((p) => p.sourceId === '9'));

  const sub = plan.ops.subsCreate.find((s) => s.sourceId === '5002');
  assert.equal(sub.durationDays, 1095);
  assert.equal(sub.endDate.toISOString(), '2028-01-10T05:30:00.000Z');
  assert.equal(plan.ops.activities.length, 3);
});

test('ورود دوباره‌ی همان داده تکراری نمی‌سازد و فقط تغییرات را به‌روز می‌کند', () => {
  const { parsed } = files();
  const first = buildImportPlan(parsed, emptySnapshot());

  const snapshot = {
    customers: first.ops.customersCreate.map((c) => ({
      id: c.id,
      sourceId: c.sourceId,
      name: c.name,
      projectCode: c.projectCode,
      description: c.description,
      isArchived: c.isArchived,
    })),
    plans: first.ops.plansCreate.map((p) => ({ ...p })),
    sourcedSubs: first.ops.subsCreate.map((s) => ({ ...s })),
    legacySubs: [],
  };
  // یک تغییر در CRM که باید از Map.ir برگردد
  snapshot.customers.find((c) => c.sourceId === '103').name = 'نام قدیمی';

  const second = buildImportPlan(parsed, snapshot);
  assert.equal(second.summary.customers.created, 0);
  assert.equal(second.summary.customers.updated, 1);
  assert.equal(second.summary.customers.unchanged, 2);
  assert.equal(second.summary.subscriptions.created, 0);
  assert.equal(second.summary.subscriptions.unchanged, 3);
  assert.equal(second.summary.plans.created, 0);
  assert.equal(second.ops.customersUpdate[0].data.name, 'شرکت ج');
});

test('مشتری قدیمی از روی کد پروژه وصل می‌شود و اشتراک قدیمی‌اش جایگزین‌شده می‌شود', () => {
  const { parsed } = files([{ name: 'current_plans.csv', text: CURRENT }]);
  const snapshot = {
    customers: [
      { id: 'old-1', sourceId: null, name: 'شرکت نمونه، الف', projectCode: 101, description: null, isArchived: false },
      { id: 'old-x', sourceId: null, name: 'مشتری دستی', projectCode: 777, description: null, isArchived: false },
      { id: 'gone', sourceId: '555', name: 'حذف‌شده از مبدأ', projectCode: 555, description: null, isArchived: false },
    ],
    plans: [{ id: 'plan-old', sourceId: null, name: 'حرفه‌ای', price: null, isActive: true }],
    sourcedSubs: [],
    legacySubs: [
      { id: 'legacy-sub', customerId: 'old-1', status: 'active' },
      { id: 'manual-sub', customerId: 'old-x', status: 'active' },
    ],
  };

  const plan = buildImportPlan(parsed, snapshot, { supersedeLegacy: true });
  assert.equal(plan.summary.customers.linked, 1);
  assert.equal(plan.summary.customers.created, 2);
  const link = plan.ops.customersUpdate.find((u) => u.id === 'old-1');
  assert.equal(link.data.sourceId, '101');
  assert.equal(link.data.description, 'شرکت الف');

  assert.equal(plan.summary.plans.linked, 1);
  assert.equal(plan.ops.plansUpdate.find((u) => u.id === 'plan-old').data.sourceId, '1');
  assert.equal(plan.ops.subsCreate.find((s) => s.sourceId === '5002').planId, 'plan-old');

  assert.deepEqual(plan.ops.legacySupersede, ['legacy-sub']);
  assert.equal(plan.checks.unmatchedLegacy.count, 1);
  assert.equal(plan.checks.missingFromExport.count, 1);

  // 103 فعال است ولی اشتراکش به‌خاطر تاریخ نامعتبر وارد نشد؛ 102 غیرفعال است و اشتراک فعال ندارد
  assert.equal(plan.checks.currentPlans.mismatchCount, 1);
  assert.equal(plan.checks.currentPlans.samples[0].customerSourceId, '103');

  // حتی با گزینه‌ی خاموش، اشتراک فعال قدیمی باید کنار برود چون مشتری از Map.ir اشتراک فعال می‌گیرد
  const keep = buildImportPlan(parsed, snapshot, { supersedeLegacy: false });
  assert.deepEqual(keep.ops.legacySupersede, ['legacy-sub']);
});

test('چند دوره‌ی فعال هم‌زمان برای یک مشتری: فقط یکی فعال می‌ماند', () => {
  const subs = `source_id,customer_source_id,source_plan_id,plan_name,start_date,end_date,status,notes
7001,101,2,پایه,2025-01-01 00:00:00,2027-01-01 00:00:00,active,
7002,101,1,حرفه‌ای,2025-01-01 00:00:00,2027-01-01 00:00:00,active,
7003,102,2,پایه,2025-01-01 00:00:00,2027-01-01 00:00:00,active,
7004,102,1,حرفه‌ای,2025-06-01 00:00:00,2027-01-01 00:00:00,active,
`;
  const current = `customer_source_id,customer_name,current_plan_id,current_plan_name,current_start_date,current_end_date,current_status
101,الف,1,حرفه‌ای,,,active
`;
  const { parsed } = parseImportFiles([
    { name: 'customers.csv', text: CUSTOMERS },
    { name: 'plans.csv', text: PLANS },
    { name: 'subscriptions.csv', text: subs },
    { name: 'current_plans.csv', text: current },
  ]);
  const plan = buildImportPlan(parsed, emptySnapshot());
  const statusOf = (sid) => plan.ops.subsCreate.find((s) => s.sourceId === sid).status;
  // 101: پلن فعلی در Map.ir پلن 1 است
  assert.equal(statusOf('7002'), 'active');
  assert.equal(statusOf('7001'), 'superseded');
  // 102: بدون پلن فعلی، جدیدترین تاریخ شروع
  assert.equal(statusOf('7004'), 'active');
  assert.equal(statusOf('7003'), 'superseded');
  assert.equal(plan.summary.subscriptions.activeConflictsResolved, 2);
  assert.equal(plan.checks.currentPlans.mismatchCount, 0);
});

test('اشتراک‌های قبلاً واردشده که فعال‌بودنشان عوض می‌شود', () => {
  const { parsed } = files();
  const first = buildImportPlan(parsed, emptySnapshot());
  const snapshot = {
    customers: first.ops.customersCreate.map((c) => ({ ...c })),
    plans: first.ops.plansCreate.map((p) => ({ ...p })),
    sourcedSubs: first.ops.subsCreate.map((s) => ({ ...s })),
    legacySubs: [],
  };
  const cust101 = snapshot.customers.find((c) => c.sourceId === '101').id;
  // اشتراکی که قبلاً وارد شده ولی دیگر در خروجی نیست و هنوز فعال است
  snapshot.sourcedSubs.push({ id: 'stale', sourceId: '4999', customerId: cust101, planId: null, status: 'active' });
  const plan = buildImportPlan(parsed, snapshot);
  assert.deepEqual(plan.ops.subsUpdate, [{ id: 'stale', data: { status: 'superseded' } }]);
});

test('پلن‌های حذف/ادغام‌شده در CRM دوباره ساخته نمی‌شوند و اشتراک‌ها به مقصد وصل می‌شوند', () => {
  const { parsed } = files();
  const snapshot = {
    ...emptySnapshot(),
    plans: [{ id: 'crm-target', sourceId: null, name: 'سازمانی', price: null, isActive: true }],
    planAliases: [
      { sourceId: '1', planId: 'crm-target' }, // ادغام‌شده
      { sourceId: '3', planId: null }, // حذف‌شده بدون اشتراک
    ],
  };
  const plan = buildImportPlan(parsed, snapshot, { timezone: 'tehran' });

  assert.ok(!plan.ops.plansCreate.some((p) => p.sourceId === '1' || p.sourceId === '3'));
  assert.ok(plan.ops.plansCreate.some((p) => p.sourceId === '2'));
  assert.equal(plan.summary.plans.removedInCrm, 2);
  assert.ok(!plan.ops.plansUpdate.some((u) => u.id === 'crm-target'));
  assert.equal(plan.ops.subsCreate.find((s) => s.sourceId === '5002').planId, 'crm-target');
  assert.equal(plan.ops.subsCreate.find((s) => s.sourceId === '5001').planId, 'crm-target');
});

test('رد شدن ردیف قدیمی نباید با اشتراک فعال جدید تداخل ایجاد کند', () => {
  const { parsed } = files();
  const first = buildImportPlan(parsed, emptySnapshot());
  const customer = first.ops.customersCreate.find((c) => c.sourceId === '101');
  const snapshot = {
    ...emptySnapshot(),
    customers: [customer],
    sourcedSubs: [{ id: 'old', sourceId: '4999', customerId: customer.id, status: 'active' }],
  };
  parsed.subscriptions.records.push({
    source_id: '4999', customer_source_id: '101', status: 'active', start_date: '2025-02-31',
  });
  const plan = buildImportPlan(parsed, snapshot);
  assert.deepEqual(plan.ops.subsUpdate, [{ id: 'old', data: { status: 'superseded' } }]);
});

test('۹ پلن و ۲۴ شناسه اشتراک فقط ۹ پلن می‌سازند و ورود دوم بدون تغییر است', () => {
  const { parsed } = files();
  parsed.plans.records = Array.from({length: 9}, (_, i) => ({
    source_id: String(i+1), plan_name: 'پلن ' + (i+1), monthly_price_toman: '100',
  }));
  parsed.subscriptions.records = Array.from({length: 24}, (_, i) => ({
    source_id: String(i+1), source_plan_id: String(i+1), customer_source_id: '101', status: 'expired',
  }));
  const first = buildImportPlan(parsed, emptySnapshot());
  assert.equal(first.ops.plansCreate.length, 9);
  assert.equal(first.summary.plans.missingReferences, 15);
  assert.equal(first.ops.subsCreate.filter(s => !s.planId).length, 15);
  const snapshot = {
    ...emptySnapshot(), plans: first.ops.plansCreate, customers: first.ops.customersCreate,
    sourcedSubs: first.ops.subsCreate,
  };
  assert.equal(buildImportPlan(parsed, snapshot).hasChanges, false);
  snapshot.plans.push({id: 'manual', isActive: true}, {id: 'old', sourceId: '10', isActive: true});
  snapshot.sourcedSubs[9].planId = 'old';
  // به‌طور پیش‌فرض پلن خارج از فایل فقط گزارش می‌شود
  const report = buildImportPlan(parsed, snapshot);
  assert.deepEqual(report.ops.plansUpdate, []);
  assert.equal(report.summary.plans.missingFromFile, 1);
  assert.ok(report.issues.warnings.some((w) => w.file === 'plans'));
  const cleanup = buildImportPlan(parsed, snapshot, { retireMissingPlans: true });
  assert.deepEqual(cleanup.ops.plansUpdate, [{id: 'old', data: { isActive: false }}]);
  assert.equal(cleanup.ops.subsUpdate.length, 0);
  parsed.plans.records = [];
  assert.deepEqual(buildImportPlan(parsed, snapshot, { retireMissingPlans: true }).ops.plansUpdate, []);
});

test('تشخیص خروجی تکراری به محتوا و تنظیمات بستگی دارد، نه ترتیب فایل‌ها', () => {
  const input = [{text: PLANS}, {text: CUSTOMERS}, {text: SUBS}];
  const id = importFingerprint(input, 'tehran', true);
  assert.equal(importFingerprint(input.reverse(), 'tehran', true), id);
  assert.notEqual(importFingerprint(input, 'utc', true), id);
  assert.notEqual(importFingerprint(input, 'tehran', false), id);
  assert.notEqual(importFingerprint(input, 'tehran', true, false), id);
  assert.notEqual(importFingerprint(input.slice(1), 'tehran', true), id);
  assert.notEqual(importFingerprint(input, 'tehran', true, true, true), id);
});

test('پلن‌های بدون اشتراک به‌طور پیش‌فرض ساخته نمی‌شوند', () => {
  const { parsed } = files();
  const plan = buildImportPlan(parsed, emptySnapshot(), { timezone: 'tehran' });
  // پلن 3 در هیچ اشتراکی نیامده
  assert.ok(!plan.ops.plansCreate.some((p) => p.sourceId === '3'));
  assert.ok(plan.ops.plansCreate.some((p) => p.sourceId === '1'));
  assert.ok(plan.ops.plansCreate.some((p) => p.sourceId === '2'));
  assert.equal(plan.summary.plans.unusedSkipped, 1);

  // پلنِ بی‌اشتراکی که قبلاً در CRM هست همچنان به‌روز می‌شود
  const snap = { ...emptySnapshot(), plans: [{ id: 'p3', sourceId: '3', name: 'قدیمی', price: null, isActive: true }] };
  const again = buildImportPlan(parsed, snap, { timezone: 'tehran' });
  assert.equal(again.summary.plans.unusedSkipped, 0);
  assert.ok(again.ops.plansUpdate.some((u) => u.id === 'p3'));
});

test('تمدید پیوسته فقط تاریخ پایان و مدت را عوض می‌کند و بازخوانی دوباره تغییری ندارد', () => {
  const first = buildImportPlan(files().parsed, emptySnapshot());
  const snapshot = { ...emptySnapshot(), customers: first.ops.customersCreate, plans: first.ops.plansCreate,
    sourcedSubs: first.ops.subsCreate };
  const { parsed } = files([{ name: 'scheduled.csv', text: SCHEDULED }]);
  const active = snapshot.sourcedSubs.find(s => s.sourceId === '5002');
  const plan = buildImportPlan(parsed, snapshot);
  assert.deepEqual(plan.ops.subsUpdate, [{ id: active.id, data: {
    endDate: new Date('2028-01-10T05:30:00Z'), durationDays: 1095,
  } }]);
  Object.assign(active, plan.ops.subsUpdate[0].data);
  assert.equal(buildImportPlan(files().parsed, snapshot).ops.subsUpdate.length, 0);
  assert.equal(buildImportPlan(parsed, snapshot).hasChanges, false);
});

test('دورهٔ معکوس، فاصله‌دار یا با پلن متفاوت اعتبار اشتراک فعال را افزایش نمی‌دهد', () => {
  for (const text of [
    SCHEDULED.replace('2028-', '2026-'),
    SCHEDULED.replace('2027-01-10', '2027-01-11'),
    SCHEDULED.replace('101,1,', '101,2,'),
  ]) {
    const { parsed } = files([{ name: 'scheduled.csv', text }]);
    const plan = buildImportPlan(parsed, emptySnapshot());
    assert.equal(plan.summary.subscriptions.scheduledIgnored, 1);
    assert.equal(plan.ops.subsCreate.find(s => s.sourceId === '5002').durationDays, 730);
  }
});

test('تمدیدهای پشت سر هم با ترتیب معکوس در فایل نیز یک‌بار محاسبه می‌شوند', () => {
  const { parsed } = files([{ name: 'scheduled.csv', text: SCHEDULED }]);
  parsed.scheduled.records.unshift({ ...parsed.scheduled.records[0], source_id: '6002',
    start_date: '2028-01-10 09:00:00', end_date: '2028-02-10 09:00:00' });
  const plan = buildImportPlan(parsed, emptySnapshot());
  assert.equal(plan.summary.subscriptions.scheduledIgnored, 0);
  assert.equal(plan.ops.subsCreate.find(s => s.sourceId === '5002').durationDays, 1126);
});
