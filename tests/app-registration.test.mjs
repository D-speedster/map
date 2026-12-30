import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readRegistration } from '@/lib/app-registration';

const collection = JSON.parse(readFileSync(new URL('../deploy/AppRegistration.readonly.postman_collection.json', import.meta.url)));
const env = {
  APP_REGISTRATION_URL: 'https://test.invalid/register/',
  APP_REGISTRATION_API_KEY: 'test-key',
  APP_REGISTRATION_TOKEN: 'test-access',
  APP_REGISTRATION_ADMIN_ID: 'admin-test',
};

test('سه درخواست GET با مسیر، فیلتر و هدر کالکشن مپ منطبق هستند', async () => {
  const values = {
    APP_REGISTRATION_URL: 'https://test.invalid/register', API_KEY: 'test-key', ACCESS_TOKEN: 'test-access',
    ADMIN_USER_ID: 'admin-test', USER_ID: 'user-test', CLIENT_ID: '23',
  };
  const expand = text => text.replace(/{{(\w+)}}/g, (_, key) => values[key]);
  const cases = [
    ['users', {page:'1'}, {data:{data:[{id:1, email:'a@example.org'}], total:23}}],
    ['apps', {user:'user-test'}, {apps:[{id:23, user_id:'user-test'}]}],
    ['plans', {client:'23'}, [{id:15, request_per_day:2000}]],
  ];
  for (const [index, [kind, query, body]] of cases.entries()) {
    const expected = collection.item[index].request;
    const result = await readRegistration(kind, new URLSearchParams(query), env, async (url, opts) => {
      const fixture = new URL(expand(expected.url));
      assert.equal(url.origin + url.pathname, fixture.origin + fixture.pathname);
      assert.deepEqual([...url.searchParams], [...fixture.searchParams]);
      assert.equal(opts.method, 'GET');
      assert.equal(opts.redirect, 'error');
      assert.equal(opts.cache, 'no-store');
      for (const h of expected.header) assert.equal(opts.headers[h.key], expand(h.value));
      return Response.json(body);
    });
    assert.equal(result.items.length, 1);
    assert.equal(result.more, kind === 'users');
  }
});

test('اطلاعات حساس، کلیدها و بدنه خطای سرویس به مرورگر برنمی‌گردند', async () => {
  const query = new URLSearchParams({page:'3'});
  const data = await readRegistration('users', query, env, async url => {
    assert.equal(url.searchParams.get('$skip'), '40');
    return Response.json([{id:'42', name:'sample', password:'private',token:'private', nested:{secret:'private'}}]);
  });
  assert.ok(!JSON.stringify(data).includes('private'));
  await assert.rejects(readRegistration('users', query, env, async () =>
    new Response('private', { status: 401 })), err => err.message.includes('401') && !err.message.includes('private'));
});

test('تنظیمات ناقص، شناسه و مسیر نامعتبر قبل از ارسال رد می‌شوند', async () => {
  let calls = 0;
  for (const [kind, query, config, status] of [
    ['users', {}, {}, 503], ['users', {}, {...env, APP_REGISTRATION_URL:'http://test.invalid'}, 503],
    ['tokens', {}, env, 400], ['apps', {user:"a' or 'b"}, env, 400],
    ['plans', {client:'a/b'}, env, 400], ['users', {page:'0'}, env, 400],
  ]) {
    await assert.rejects(readRegistration(kind, new URLSearchParams(query), config, () => { calls++; }), {status});
  }
  assert.equal(calls, 0);
});

test('پاسخ نامعتبر با فهرست خالی یا مالک متفاوت اشتباه نمی‌شود', async () => {
  const read = body => readRegistration('apps', new URLSearchParams({user:'u1'}), env, async () => Response.json(body));
  assert.deepEqual((await read({data:[]})).items, []);
  await assert.rejects(read({message:'unexpected'}), {status:502});
  await assert.rejects(read([{id:1,user_id:'u2'}]), {status:502});
});
