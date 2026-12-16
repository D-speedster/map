import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dayOffset, filterProjects, filterTokens, projectState, sampleProjects, tokenState, usable,
} from '@/app/(admin)/admin/projects/model';

const today = '2026-12-29';
const projects = sampleProjects(today);
const project = projects[0];
const token = project.tokens[0];

test('اعتبار پروژه تا پایان روز انقضا و مرز هفت روز', () => {
  for (const [days, status] of [[-1, 'expired'], [0, 'soon'], [6, 'soon'], [7, 'active']]) {
    assert.equal(projectState({ ...project, expiry: dayOffset(today, days) }, today), status);
  }
});

test('توقف پروژه روی توکن اثر دارد و فعال‌سازی، لغو توکن را برنمی‌گرداند', () => {
  const paused = { ...project, enabled: false };
  assert.equal(tokenState(paused, token, today), 'paused');
  const revoked = { ...token, revoked: true };
  assert.equal(tokenState(paused, revoked, today), 'revoked');
  assert.equal(tokenState(project, revoked, today), 'revoked');
});

test('جست‌وجوی کد، ایمیل و موبایل همراه فیلتر پلن و فاکتور', () => {
  for (const search of ['۸۱۴', '٠٩٠٠٠٠٠٠٨١٤', 'BLUE@EXAMPLE.COM']) {
    assert.deepEqual(filterProjects(projects, { search, plan: project.plan, invoice: project.invoice }, today), [project]);
    assert.deepEqual(filterProjects(projects, { search, status: 'expired' }, today), []);
  }
});

test('نتایج کارت توکن‌های فعال شامل نزدیک انقضا و فاقد توکن منقضی یا لغوشده است', () => {
  const list = [{ ...project, tokens: [
    token, { ...token, expiry: today }, { ...token, expiry: dayOffset(today, -1) }, { ...token, revoked: true },
  ] }];
  const rows = filterTokens(list, { search: 'جست‌وجو', status: 'usable' }, today);
  assert.deepEqual(rows.map(row => row.state), ['active', 'soon']);
  assert.ok(rows.every(row => usable(row.state)));
});

test('مرتب‌سازی با نزدیک‌ترین تاریخ انقضای توکن یا پروژه', () => {
  const list = [project, { ...project, code: 900, expiry: today }, { ...project, code: 901,
    tokens: [{ ...token, expiry: dayOffset(today, -1) }] }];
  const rows = filterTokens(list, { search: '', sort: 'expiry' }, today);
  assert.deepEqual(rows.map(row => row.project.code), [901, 900, 900, 814, 814]);
  assert.equal(rows[1].expiry, today);
});
