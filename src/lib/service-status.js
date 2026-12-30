/**
 * پایش وضعیت سرویس‌های Map.ir
 *
 * برای هر سرویس یک «درخواست سلامت» ثابت ساخته می‌شود. ساخت مسیر و بدنه با همان توابع اعتبارسنجی بخش
 * «تست سرویس‌ها» انجام می‌شود تا درخواست‌ها دقیقاً مثل تست دستی باشند.
 */
import { validateAndBuildTileRequest } from '@/lib/tile-validation';
import { validateAndBuildGoogleTileRequest } from '@/lib/google-tiles-validation';
import { validateAndBuildStaticMapRequest } from '@/lib/static-map-validation';
import { validateAndBuildReverseRequest, validateAndBuildReversePlaqueRequest } from '@/lib/reverse-validation';
import { validateAndBuildSearchPayload } from '@/lib/search-validation';
import { validateAndBuildPlacesRequest } from '@/lib/places-validation';
import { validateAndBuildTourAreaRequest } from '@/lib/tour-area-validation';
import { validateAndBuildRouteRequest } from '@/lib/route-validation';
import { validateAndBuildDistanceMatrixRequest } from '@/lib/distance-matrix-validation';
import { validateAndBuildEtaRequest } from '@/lib/eta-validation';
import { validateAndBuildMatchRequest } from '@/lib/match-validation';
import { validateAndBuildTspRequest } from '@/lib/tsp-validation';
import { validateAndBuildGeofenceBoundariesRequest } from '@/lib/geofence-validation';

/** نقاط نمونه در تهران (میدان آزادی، میدان ونک، میدان تجریش) */
const A = { lat: 35.6997, lon: 51.338 };
const B = { lat: 35.7575, lon: 51.4098 };
const C = { lat: 35.8045, lon: 51.4337 };

/** ردِ کوتاه GPS از نمونه‌ی رسمی Map.ir (Postman collection سرویس Match) */
const MATCH_TRACE = [
  { lat: 35.732485, lon: 51.422681 },
  { lat: 35.732455, lon: 51.421879 },
  { lat: 35.732405, lon: 51.420913 },
];

/**
 * کدهایی که یعنی سرویس درخواست را پردازش کرده ولی برای داده‌ی نمونه نتیجه‌ای پیدا نکرده است.
 * این‌ها نشانه‌ی در دسترس بودن سرویس هستند، نه قطعی.
 */
export const NO_RESULT_CODES = new Set(['NoMatch', 'NoTrips', 'NoRoute', 'NoSegment', 'NoTable']);

/** آستانه‌ی «کند» به میلی‌ثانیه */
export const SLOW_MS = 2500;
export const CHECK_TIMEOUT_MS = 12000;
/** تعداد روز نگهداری تاریخچه */
export const RETENTION_DAYS = 30;

const fromPath = (v) => (v.isValid ? { method: 'GET', path: v.resolvedPath } : { error: v.errors });

/**
 * فهرست سرویس‌ها. id با شناسه‌ی سرویس در بخش تست سرویس‌ها یکی است.
 * notFoundIsUp: پاسخ ۴۰۴ هم یعنی سرویس در دسترس است (برای نقطه/کدپستی بدون داده).
 */
export const PROBES = [
  {
    id: 'tile',
    name: 'کاشی نقشه',
    enName: 'Tile',
    category: 'نقشه و کاشی',
    build: () => fromPath(validateAndBuildTileRequest({ methodId: 'raster-xyz', z: 10, x: 658, y: 404 })),
  },
  {
    id: 'google-maps-tiles',
    name: 'کاشی‌های گوگل',
    enName: 'Google Maps Tiles',
    category: 'نقشه و کاشی',
    build: () => fromPath(validateAndBuildGoogleTileRequest({ layerId: 'street', z: 10, x: 658, y: 404 })),
  },
  {
    id: 'static-map',
    name: 'کروکی نقشه',
    enName: 'Static Map',
    category: 'نقشه و کاشی',
    build: () =>
      fromPath(
        validateAndBuildStaticMapRequest({
          width: 200,
          height: 150,
          zoom_level: 12,
          markers: [{ color: 'blue', label: 'A', lat: A.lat, lon: A.lon }],
        })
      ),
  },
  {
    id: 'reverse',
    name: 'آدرس‌یابی',
    enName: 'Reverse',
    category: 'مکان و آدرس',
    build: () => fromPath(validateAndBuildReverseRequest({ modeId: 'fast', lat: A.lat, lon: A.lon })),
  },
  {
    id: 'reverse-with-plaque',
    name: 'آدرس‌یابی پلاک‌دار',
    enName: 'Reverse with Plaque',
    category: 'مکان و آدرس',
    build: () => fromPath(validateAndBuildReversePlaqueRequest({ lat: A.lat, lon: A.lon })),
  },
  {
    id: 'search',
    name: 'جست‌وجو',
    enName: 'Search',
    category: 'مکان و آدرس',
    build: () => {
      const v = validateAndBuildSearchPayload({ text: 'میدان آزادی', selectValues: [], lat: A.lat, lon: A.lon });
      return v.isValid ? { method: 'POST', path: '/search/v2', body: v.payload } : { error: v.errors };
    },
  },
  {
    id: 'places',
    name: 'مکان‌نما',
    enName: 'Places',
    category: 'مکان و آدرس',
    build: () =>
      fromPath(validateAndBuildPlacesRequest({ modeId: 'air-nearest', lat: A.lat, lon: A.lon, subcategory: 'aerodrome' })),
  },
  {
    id: 'tour-area',
    name: 'محدوده‌ی کدپستی',
    enName: 'Tour Area',
    category: 'مکان و آدرس',
    notFoundIsUp: true,
    build: () => fromPath(validateAndBuildTourAreaRequest({ modeId: 'tour-province', postalcode: '1458889694' })),
  },
  {
    id: 'route',
    name: 'مسیریابی',
    enName: 'Route',
    category: 'مسیریابی و ناوگان',
    build: () => fromPath(validateAndBuildRouteRequest({ routeType: 'route', inputMode: 'coordinates', points: [A, B] })),
  },
  {
    id: 'distance-matrix',
    name: 'ماتریس فاصله',
    enName: 'Distance Matrix',
    category: 'مسیریابی و ناوگان',
    build: () =>
      fromPath(validateAndBuildDistanceMatrixRequest({
          origins: [{ id: 'a', ...A }],
          destinations: [
            { id: 'b', ...B },
            { id: 'c', ...C },
          ],
          sorted: false,
          filterType: 'distance',
        })),
  },
  {
    id: 'eta',
    name: 'زمان رسیدن',
    enName: 'ETA',
    category: 'مسیریابی و ناوگان',
    build: () => fromPath(validateAndBuildEtaRequest({ mode: 'coordinates', points: [A, B] })),
  },
  {
    id: 'tsp',
    name: 'بهینه‌سازی مسیر (TSP)',
    enName: 'TSP',
    category: 'مسیریابی و ناوگان',
    build: () =>
      fromPath(validateAndBuildTspRequest({
          points: [A, B, C],
          roundtrip: true,
          source: 'any',
          destination: 'any',
          steps: false,
          annotations: 'false',
          geometries: 'polyline',
          overview: 'simplified',
        })),
  },
  {
    id: 'match',
    name: 'نگاشت مختصات',
    enName: 'Match',
    category: 'تحلیل مکانی',
    // Map Matching به ردِ GPS واقعی نیاز دارد: نقاط نزدیک به هم
    build: () =>
      fromPath(
        validateAndBuildMatchRequest({
          points: MATCH_TRACE,
        })
      ),
  },
  {
    id: 'geofence',
    name: 'حصار جغرافیایی',
    enName: 'Geofence',
    category: 'تحلیل مکانی',
    notFoundIsUp: true,
    build: () => fromPath(validateAndBuildGeofenceBoundariesRequest({ lat: A.lat, lon: A.lon })),
  },
];

export const PROBE_IDS = PROBES.map((p) => p.id);

/**
 * نتیجه‌ی یک درخواست را دسته‌بندی می‌کند.
 * up: سالم | slow: سالم ولی کند | auth: توکن نامعتبر یا بدون دسترسی | limited: محدودیت تعداد درخواست
 * down: خطای سرور، قطعی یا Timeout | error: خطای دیگر درخواست (4xx)
 */
export function classifyResult({ statusCode, durationMs, networkError, timedOut, upstreamCode, upstreamHtml }, probe = {}) {
  if (timedOut) return 'down';
  if (networkError || statusCode == null) return 'down';
  if (statusCode === 401 || statusCode === 403) return 'auth';
  if (statusCode === 429) return 'limited';
  // ۴۰۴ با صفحه‌ی HTML از درگاه می‌آید، نه از خود سرویس: یعنی این مسیر روی آدرس پایه وجود ندارد
  if (statusCode === 404 && upstreamHtml && !probe.notFoundIsUp) return 'missing';
  const ok =
    (statusCode >= 200 && statusCode < 300) ||
    (statusCode === 404 && probe.notFoundIsUp) ||
    (statusCode >= 400 && statusCode < 500 && NO_RESULT_CODES.has(upstreamCode));
  if (ok) return durationMs > SLOW_MS ? 'slow' : 'up';
  if (statusCode >= 500) return 'down';
  return 'error';
}

/** نتیجه‌هایی که یعنی سرویس پاسخ داده و در دسترس بوده است (برای درصد دسترس‌پذیری). */
export const AVAILABLE_OUTCOMES = new Set(['up', 'slow']);
/** نتیجه‌هایی که درباره‌ی سلامت سرویس چیزی نمی‌گویند و در درصد حساب نمی‌شوند. */
export const NEUTRAL_OUTCOMES = new Set(['auth', 'limited', 'missing']);

export const OUTCOME_META = {
  up: { label: 'فعال', tone: 'green' },
  slow: { label: 'کند', tone: 'amber' },
  down: { label: 'قطع', tone: 'red' },
  error: { label: 'خطا در پاسخ', tone: 'red' },
  auth: { label: 'مشکل توکن', tone: 'slate' },
  limited: { label: 'محدودیت درخواست', tone: 'slate' },
  missing: { label: 'سرویس پیدا نشد', tone: 'slate' },
  unknown: { label: 'بررسی‌نشده', tone: 'slate' },
};

const OUTCOME_MESSAGES = {
  auth: 'توکن نامعتبر است یا به این سرویس دسترسی ندارد.',
  limited: 'سقف تعداد درخواست توکن پر شده است.',
  missing: 'مسیر این سرویس روی آدرس پایه وجود ندارد (۴۰۴). احتمالاً برای این حساب فعال نیست یا آدرسش فرق دارد.',
};

/** کد و پیام خطا را از بدنه‌ی پاسخ بیرون می‌کشد (برای نمایش علت). */
export function readUpstreamError(text, token = '') {
  const safeDetail = value => {
    if (!value) return null;
    const masked = token && (token.length >= 8 || value === token)
      ? value.replaceAll(token, '[redacted]') : value;
    return masked.slice(0, 160);
  };
  if (!text) return { code: null, detail: null };
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    const raw = String(text);
    const isHtml = /<(html|head|body|!doctype|style|title)\b/i.test(raw);
    const clean = (v) => v.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    // در صفحه‌ی HTML عنوان یا h1 گویاتر است؛ style و script کنار گذاشته می‌شوند
    const titled = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || raw.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const plain = titled
      ? clean(titled[1])
      : clean(raw.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, ' '));
    return { code: null, detail: safeDetail(plain), isHtml };
  }
  if (!body || typeof body !== 'object') return { code: null, detail: null };
  const pick = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const code = pick(body.code) || pick(body.error?.code) || pick(body.status);
  const message =
    pick(body.message) || pick(body.error?.message) || pick(body.error) || pick(body.detail) || pick(body.msg);
  const detail = [code, message].map(safeDetail).filter(Boolean).join(': ');
  return { code, detail: detail ? detail.slice(0, 160) : null };
}

/** یک درخواست سلامت را اجرا می‌کند. هرگز throw نمی‌کند. */
export async function runProbe(probe, { baseUrl, token, timeoutMs = CHECK_TIMEOUT_MS, fetchImpl = fetch }) {
  const built = probe.build();
  if (built.error) {
    return { serviceId: probe.id, outcome: 'error', statusCode: null, durationMs: null, message: 'درخواست نمونه معتبر نیست.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const res = await fetchImpl(`${baseUrl}${built.path}`, {
      method: built.method,
      headers: { 'x-api-key': token, ...(built.body ? { 'Content-Type': 'application/json' } : {}) },
      body: built.body ? JSON.stringify(built.body) : undefined,
      signal: controller.signal,
      redirect: 'error',
      cache: 'no-store',
    });
    // بدنه کامل خوانده می‌شود تا زمان پاسخ واقعی باشد؛ برای پاسخ ناموفق علت خطا هم از آن خوانده می‌شود
    const isOk = res.status >= 200 && res.status < 300;
    let upstream = { code: null, detail: null };
    if (isOk) {
      await res.arrayBuffer().catch(() => null);
    } else {
      const text = await res.text().catch(() => '');
      upstream = readUpstreamError(text, token);
      if (!upstream.isHtml && /text\/html/i.test(res.headers?.get?.('content-type') || '')) upstream.isHtml = true;
    }
    const durationMs = Date.now() - started;
    const outcome = classifyResult(
      { statusCode: res.status, durationMs, upstreamCode: upstream.code, upstreamHtml: !!upstream.isHtml },
      probe
    );
    let message = null;
    if (!isOk && (outcome === 'up' || outcome === 'slow')) {
      message = `سرویس پاسخ داد ولی برای داده‌ی نمونه نتیجه‌ای نداشت (${upstream.detail || res.status})`;
    } else if (!isOk) {
      message = [OUTCOME_MESSAGES[outcome] || `کد پاسخ ${res.status}`, upstream.detail].filter(Boolean).join(' — ');
    }
    return { serviceId: probe.id, outcome, statusCode: res.status, durationMs, message };
  } catch (err) {
    const durationMs = Date.now() - started;
    const timedOut = err?.name === 'AbortError';
    return {
      serviceId: probe.id,
      outcome: 'down',
      statusCode: null,
      durationMs,
      message: timedOut ? `بدون پاسخ تا ${Math.round(timeoutMs / 1000)} ثانیه` : 'خطای شبکه در ارتباط با سرویس',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** اجرای چند درخواست با حداکثر concurrency هم‌زمان. */
export async function runProbes(probes, options, concurrency = 4) {
  const results = new Array(probes.length);
  let next = 0;
  const worker = async () => {
    while (next < probes.length) {
      const i = next++;
      results[i] = await runProbe(probes[i], options);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, probes.length) }, worker));
  return results;
}

/**
 * خلاصه‌ی وضعیت یک سرویس از روی تاریخچه (جدیدترین اول).
 * uptime فقط بر اساس بررسی‌هایی است که درباره‌ی سلامت سرویس چیزی می‌گویند.
 */
export function summarizeChecks(checks, now = new Date()) {
  const within = (ms) => checks.filter((c) => now - new Date(c.checkedAt) <= ms);
  const uptime = (list) => {
    const relevant = list.filter((c) => !NEUTRAL_OUTCOMES.has(c.outcome));
    if (!relevant.length) return null;
    return (relevant.filter((c) => AVAILABLE_OUTCOMES.has(c.outcome)).length / relevant.length) * 100;
  };
  const day = within(24 * 3600 * 1000);
  const latencies = day.filter((c) => AVAILABLE_OUTCOMES.has(c.outcome) && c.durationMs != null).map((c) => c.durationMs);
  const lastProblem = checks.find((c) => !AVAILABLE_OUTCOMES.has(c.outcome) && !NEUTRAL_OUTCOMES.has(c.outcome));
  return {
    latest: checks[0] || null,
    uptime24h: uptime(day),
    uptime7d: uptime(within(7 * 24 * 3600 * 1000)),
    avgLatency24h: latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null,
    lastProblem: lastProblem || null,
  };
}

/** وضعیت کلی همه‌ی سرویس‌ها از آخرین نتیجه‌ها. */
export function overallState(latestOutcomes) {
  const known = latestOutcomes.filter(Boolean);
  if (!known.length) return 'unknown';
  if (known.every((o) => o === 'auth')) return 'auth';
  const bad = known.filter((o) => o === 'down' || o === 'error').length;
  if (bad === known.length) return 'outage';
  if (bad > 0) return 'partial';
  if (known.some((o) => o === 'slow' || o === 'limited' || o === 'auth' || o === 'missing')) return 'degraded';
  return 'operational';
}
