import test from 'node:test';
import assert from 'node:assert/strict';
import { customerProjects, dailyQuota, projectPlanOptions } from '@/lib/customer-projects';
import { projectState, filterProjects, tokenState } from '@/app/(admin)/admin/projects/model';

const today = '2026-12-21';
const customer = { id: 'a', projectCode: 23, name: 'مشتری', subscriptions: [] };

test('تمدید روی همان پلن و ارتقا فقط با سقف روزانه بالاتر', () => {
  const project = { planId: 'a', quota: 1000 };
  const plans = [{ id: 'a', quota: 1000 }, { id: 'b', quota: null },
    { id: 'c', quota: 1000 }, { id: 'd', quota: 40000 }];
  assert.deepEqual(projectPlanOptions(plans, project, 'renewal'), [plans[0]]);
  assert.deepEqual(projectPlanOptions(plans, project, 'plan_change'), [plans[3]]);
  assert.deepEqual(projectPlanOptions(plans, { quota: null }, 'plan_change'), []);
  assert.equal(dailyQuota({ description: 'سقف درخواست روزانه: ۴۰٬۰۰۰' }), 40000);
  assert.equal(dailyQuota(null), null);
});

test('فقط پروژه‌های مشتریان بایگانی‌نشده، بدون ساختن پلن یا مصرف فرضی', async () => {
  const db = { customer: { findMany: async ({ where, select }) => {
    assert.deepEqual(where, { isArchived: false, projectCode: { not: null } });
    assert.equal(select.subscriptions.where.status, 'active');
    return [customer];
  } } };
  const rows = await customerProjects(db);
  assert.equal(projectState(rows[0], today), 'missing');
  assert.equal(rows[0].quota, null);
  assert.deepEqual(filterProjects(rows, { search: '۲۳', plan: '__missing__' }, today), rows);
});

test('جزئیات پروژه با کد و شناسه مشتری، تاریخ تهران و سقف پلن ثبت‌شده', async () => {
  const db = { customer: { findMany: async ({ where }) => {
    assert.deepEqual(where, { isArchived: false, projectCode: 23, id: 'a' });
    return [{ ...customer, subscriptions: [{
      plan: { name: 'اقتصادی', description: 'سقف درخواست روزانه: 400000' },
      endDate: new Date('2026-12-20T21:00:00Z'),
    }] }];
  } } };
  const [p] = await customerProjects(db, 23, 'a');
  assert.equal(p.plan, 'اقتصادی');
  assert.equal(p.quota, 400000);
  assert.equal(p.expiry, today);
  assert.equal(projectState(p, today), 'soon');
  assert.equal(tokenState(p, { expiry: '2027-01-01' }, '2026-12-22'), 'expired');
  assert.equal(projectState({ ...p, expiry: null }, today), 'unknown');
  assert.equal(projectState({ ...p, start: '2026-12-24', expiry: '2027-01-01' }, today), 'future');
});
