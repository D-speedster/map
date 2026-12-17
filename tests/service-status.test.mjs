import test from 'node:test';
import assert from 'node:assert/strict';
import { PROBES, SLOW_MS, classifyResult, overallState, runProbe, summarizeChecks } from '../src/lib/service-status.js';

test('درخواست سلامت همه‌ی سرویس‌ها با اعتبارسنجی بخش تست سرویس‌ها معتبر است', () => {
  for (const probe of PROBES) {
    const built = probe.build();
    assert.equal(built.error, undefined, `${probe.id}: ${JSON.stringify(built.error)}`);
    assert.ok(built.path.startsWith('/'), probe.id);
    assert.ok(['GET', 'POST'].includes(built.method), probe.id);
  }
  assert.equal(new Set(PROBES.map((p) => p.id)).size, PROBES.length);
});

test('دسته‌بندی نتیجه', () => {
  assert.equal(classifyResult({ statusCode: 200, durationMs: 100 }), 'up');
  assert.equal(classifyResult({ statusCode: 200, durationMs: SLOW_MS + 1 }), 'slow');
  assert.equal(classifyResult({ statusCode: 401, durationMs: 50 }), 'auth');
  assert.equal(classifyResult({ statusCode: 429, durationMs: 50 }), 'limited');
  assert.equal(classifyResult({ statusCode: 503, durationMs: 50 }), 'down');
  assert.equal(classifyResult({ statusCode: 400, durationMs: 50 }), 'error');
  assert.equal(classifyResult({ statusCode: 404, durationMs: 50 }), 'error');
  assert.equal(classifyResult({ statusCode: 404, durationMs: 50 }, { notFoundIsUp: true }), 'up');
  assert.equal(classifyResult({ timedOut: true }), 'down');
});

test('اجرای درخواست: توکن در هدر، Timeout و خطای شبکه', async () => {
  const probe = PROBES.find((p) => p.id === 'search');
  let seen;
  const ok = await runProbe(probe, {
    baseUrl: 'https://x.test',
    token: 'T',
    fetchImpl: async (url, init) => {
      seen = { url, init };
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(ok.outcome, 'up');
  assert.equal(seen.url, 'https://x.test/search/v2');
  assert.equal(seen.init.headers['x-api-key'], 'T');
  assert.equal(seen.init.method, 'POST');

  const failed = await runProbe(probe, { baseUrl: 'https://x.test', token: 'T', fetchImpl: async () => { throw new TypeError('fetch failed'); } });
  assert.equal(failed.outcome, 'down');

  const slow = await runProbe(probe, {
    baseUrl: 'https://x.test',
    token: 'T',
    timeoutMs: 20,
    fetchImpl: (url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('a'), { name: 'AbortError' })))),
  });
  assert.equal(slow.outcome, 'down');
  assert.match(slow.message, /بدون پاسخ/);
});

test('خلاصه‌ی تاریخچه و وضعیت کلی', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const at = (h) => new Date(now.getTime() - h * 3600e3);
  const checks = [
    { outcome: 'up', durationMs: 200, checkedAt: at(1) },
    { outcome: 'auth', durationMs: 50, checkedAt: at(2) },
    { outcome: 'down', durationMs: null, checkedAt: at(3) },
    { outcome: 'up', durationMs: 400, checkedAt: at(30) },
  ];
  const s = summarizeChecks(checks, now);
  assert.equal(s.uptime24h, 50); // auth حساب نمی‌شود
  assert.ok(Math.abs(s.uptime7d - 66.67) < 0.1);
  assert.equal(s.avgLatency24h, 200);
  assert.equal(s.lastProblem.outcome, 'down');

  assert.equal(overallState([]), 'unknown');
  assert.equal(overallState(['up', 'up']), 'operational');
  assert.equal(overallState(['up', 'slow']), 'degraded');
  assert.equal(overallState(['up', 'down']), 'partial');
  assert.equal(overallState(['down', 'error']), 'outage');
  assert.equal(overallState(['auth', 'auth']), 'auth');
});

test('علت خطا از بدنه‌ی پاسخ خوانده می‌شود و «بدون نتیجه» یعنی سرویس پاسخ داده است', async () => {
  const { readUpstreamError } = await import('../src/lib/service-status.js');
  assert.deepEqual(readUpstreamError('{"code":"NoMatch","message":"Could not match the trace."}'), {
    code: 'NoMatch',
    detail: 'NoMatch: Could not match the trace.',
  });
  assert.equal(readUpstreamError('<html><body>Not Found</body></html>').detail, 'Not Found');
  assert.equal(classifyResult({ statusCode: 400, durationMs: 50, upstreamCode: 'NoMatch' }), 'up');
  assert.equal(classifyResult({ statusCode: 404, durationMs: 50, upstreamCode: 'NotFound' }), 'error');

  const probe = PROBES.find((p) => p.id === 'eta');
  const bad = await runProbe(probe, {
    baseUrl: 'https://x.test',
    token: 'T',
    fetchImpl: async () => new Response('{"code":"InvalidQuery","message":"Query string malformed"}', { status: 400 }),
  });
  assert.equal(bad.outcome, 'error');
  assert.match(bad.message, /InvalidQuery: Query string malformed/);

  const noTrips = await runProbe(PROBES.find((p) => p.id === 'tsp'), {
    baseUrl: 'https://x.test',
    token: 'T',
    fetchImpl: async () => new Response('{"code":"NoTrips"}', { status: 400 }),
  });
  assert.equal(noTrips.outcome, 'up');
  assert.match(noTrips.message, /NoTrips/);
});

test('۴۰۴ با صفحه‌ی HTML یعنی سرویس روی آدرس پایه پیدا نشد و در درصد حساب نمی‌شود', async () => {
  const html = '<html><head><title>404 Not Found</title><style>body { background-color: #fff; }</style></head><body><h1>Not Found</h1></body></html>';
  const r = await runProbe(PROBES.find((p) => p.id === 'match'), {
    baseUrl: 'https://x.test',
    token: 'T',
    fetchImpl: async () => new Response(html, { status: 404, headers: { 'content-type': 'text/html' } }),
  });
  assert.equal(r.outcome, 'missing');
  assert.match(r.message, /404 Not Found$/);
  assert.doesNotMatch(r.message, /background-color/);
  // بدون title هم style نباید در پیام بیاید
  const { readUpstreamError } = await import('../src/lib/service-status.js');
  assert.equal(readUpstreamError('<html><style>body{color:red}</style><body><p>gone</p></body></html>').detail, 'gone');
  // محدوده‌ی کدپستی: ۴۰۴ یعنی داده نیست، نه نبود سرویس
  assert.equal(classifyResult({ statusCode: 404, durationMs: 10, upstreamHtml: true }, { notFoundIsUp: true }), 'up');
  assert.equal(summarizeChecks([{ outcome: 'missing', checkedAt: new Date() }]).uptime24h, null);
  assert.equal(overallState(['up', 'missing']), 'degraded');
});

test('ETA از مسیر فعال /eta/driving/ استفاده می‌کند (نمونه‌ی Postman رسمی)', async () => {
  const { validateAndBuildEtaRequest } = await import('../src/lib/eta-validation.js');
  const v = validateAndBuildEtaRequest({
    mode: 'coordinates',
    points: [
      { lon: '51.339884', lat: '35.719897' },
      { lon: '51.371040', lat: '35.721221' },
    ],
  });
  assert.equal(v.isValid, true);
  assert.match(v.resolvedPath, /^\/eta\/driving\/51\.339884,35\.719897;51\.37104,35\.721221$|^\/eta\/driving\/51\.339884,35\.719897;51\.371040,35\.721221$/);
  assert.match(PROBES.find((p) => p.id === 'eta').build().path, /^\/eta\/driving\//);
});
