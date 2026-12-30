import test from 'node:test';
import assert from 'node:assert/strict';
import { changeStatusToken, resolveStatusToken } from '@/lib/status-token';
import { runProbe, PROBES } from '@/lib/service-status';

test('مدیریت توکن پایش فقط توسط مدیر، اولویت پنل، رمزگذاری و بازگشت به تنظیمات سرور', async t => {
  const env = { ...process.env };
  t.after(() => {
    for (const name of ['NEXTAUTH_SECRET', 'MAP_IR_STATUS_TOKEN']) {
      if (env[name] == null) delete process.env[name];
      else process.env[name] = env[name];
    }
  });
  process.env.NEXTAUTH_SECRET = 'test-secret-only';
  process.env.MAP_IR_STATUS_TOKEN = 'env-test-token';
  let row = null;
  const logs = [];
  const db = {
    serviceStatusToken: {
      findUnique: () => row,
      upsert: ({ create, update }) => { row = row ? { ...row, ...update } : create; },
      deleteMany: () => { row = null; },
    },
    auditLog: { create: data => logs.push(data) },
    $transaction: ops => Promise.all(ops),
  };
  const admin = { id: 'a', role: 'Administrator' };
  const user = { id: 'b', role: 'Operator' };
  assert.equal((await resolveStatusToken(db)).token, 'env-test-token');
  assert.equal(await changeStatusToken(db, user, 'panel-test-token'), 403);
  assert.equal(await changeStatusToken(db, admin, 'bad\nheader'), 400);
  assert.equal(await changeStatusToken(db, admin, '  '), 400);
  assert.equal(logs.length, 0);
  assert.equal(await changeStatusToken(db, admin, ' panel-test-token '), 200);
  const { config, token } = await resolveStatusToken(db);
  assert.equal(token, 'panel-test-token');
  assert.equal(config.panelToken, true);
  assert.ok(!JSON.stringify({ row, logs, config }).includes(token));
  assert.equal(await changeStatusToken(db, user, null), 403);
  assert.equal(await changeStatusToken(db, admin, 'replacement'), 200);
  assert.equal((await resolveStatusToken(db)).token, 'replacement');
  process.env.NEXTAUTH_SECRET = 'rotated';
  const broken = await resolveStatusToken(db);
  assert.equal(broken.config.unreadable, true);
  assert.equal(broken.token, '');
  assert.equal(await changeStatusToken(db, admin, null), 200);
  assert.equal((await resolveStatusToken(db)).token, 'env-test-token');
  delete process.env.MAP_IR_STATUS_TOKEN;
  assert.equal((await resolveStatusToken(db)).config.serverToken, false);
  assert.equal(logs.length, 3);
});

test('توکن برگشتی در پیام خطای سرویس وارد تاریخچه نمی‌شود', async () => {
  const token = 'example-private-value';
  const result = await runProbe(PROBES[0], {
    token, baseUrl: 'https://example.test',
    fetchImpl: async () => new Response(JSON.stringify({message: token}), {status: 401}),
  });
  assert.equal(result.statusCode, 401);
  assert.ok(!JSON.stringify(result).includes(token));
});
