import { randomUUID } from 'node:crypto';
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { errorResponse, serverErrorResponse, successResponse, unauthorizedResponse } from '@/lib/api-response';
import { checkRateLimit } from '@/lib/rate-limit';
import { getMapIrBaseUrl } from '@/config/mapApi';
import { PROBES, runProbes } from '@/lib/service-status';
import { loadStatusOverview, saveRun } from '@/lib/service-status-server';
import { normalizeStatusToken, resolveStatusToken } from '@/lib/status-token';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** فاصله‌ی حداقل بین بررسی‌های خودکار (اگر چند ادمین هم‌زمان صفحه را باز کرده باشند) */
const AUTO_MIN_INTERVAL_MS = 4 * 60 * 1000;

/**
 * اجرای بررسی سلامت همه‌ی سرویس‌ها.
 * body: { token?: string, auto?: boolean }
 * اولویت با توکن پنل و سپس تنظیمات سرور است. توکن موقت فقط برای بررسی دستی است.
 */
export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return unauthorizedResponse();

  let body = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    body = {};
  }

  const baseUrl = getMapIrBaseUrl();
  if (!baseUrl) {
    return errorResponse('آدرس پایه‌ی سرویس‌ها (MAP_IR_BASE_URL) در تنظیمات سرور نیست.', ['missing_base_url'], 503);
  }
  try {
    const saved = await resolveStatusToken(prisma);
    const token = saved.token || (body.auto === true ? '' : normalizeStatusToken(body.token));
    if (!token) return errorResponse('برای بررسی، توکن معتبر وارد کنید.', ['missing_token'], 400);
    if (body.auto === true) {
      const last = await prisma.serviceCheck.findFirst({ orderBy: { checkedAt: 'desc' }, select: { checkedAt: true } });
      if (last && Date.now() - last.checkedAt.getTime() < AUTO_MIN_INTERVAL_MS) {
        return successResponse({ ...(await loadStatusOverview(prisma)), skipped: true }, 'بررسی اخیر هنوز تازه است.');
      }
    }

    const rate = checkRateLimit(`service-status:${session.user.id}`, { windowMs: 20 * 1000, maxRequests: 1 });
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: `لطفاً ${rate.retryAfterSeconds} ثانیه‌ی دیگر دوباره بررسی کنید.`, data: {}, errors: ['rate_limited'] },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const results = await runProbes(PROBES, { baseUrl, token });
    await saveRun(prisma, results, { runId: randomUUID(), triggeredById: session.user.id });
    const overview = await loadStatusOverview(prisma);
    return successResponse(overview, 'بررسی سرویس‌ها انجام شد.');
  } catch (err) {
    return serverErrorResponse('خطا در بررسی سرویس‌ها', err);
  }
}
