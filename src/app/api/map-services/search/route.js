import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { errorResponse, unauthorizedResponse } from '@/lib/api-response';
import { getMapIrBaseUrl, MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { checkRateLimit } from '@/lib/rate-limit';
import { validateAndBuildSearchPayload } from '@/lib/search-validation';

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return unauthorizedResponse();
  }

  const rateKey = `search:${session.user?.id || session.user?.username || 'admin'}`;
  const rate = checkRateLimit(rateKey, { windowMs: 60 * 1000, maxRequests: 30 });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        message: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کنید.',
        data: {},
        errors: ['rate_limit_exceeded'],
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('بدنه درخواست JSON معتبر نیست.', ['invalid_json'], 400);
  }

  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!token) {
    return errorResponse('توکن API برای ارسال درخواست الزامی است.', ['missing_token'], 400);
  }

  const validation = validateAndBuildSearchPayload(body?.params || {});
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی نامعتبر هستند.',
      Object.values(validation.errors),
      400
    );
  }

  const baseUrl = getMapIrBaseUrl();
  if (!baseUrl) {
    return errorResponse(
      'آدرس پایه سرویس (MAP_IR_BASE_URL) در تنظیمات محیطی سرور پیکربندی نشده است.',
      ['missing_base_url'],
      503
    );
  }

  const targetUrl = `${baseUrl}/search/v2`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MAP_IR_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'x-api-key': token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(validation.payload),
      signal: controller.signal,
      cache: 'no-store',
    });

    const durationMs = Date.now() - startedAt;
    const rawText = await upstreamRes.text();

    let parsedBody;
    if (!rawText) {
      parsedBody = null;
    } else {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = { rawText };
      }
    }

    const responseHeaders = {};
    upstreamRes.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'set-cookie') {
        responseHeaders[key] = value;
      }
    });

    return NextResponse.json(
      {
        success: upstreamRes.ok,
        message: upstreamRes.ok
          ? 'درخواست با موفقیت انجام شد.'
          : `سرویس با کد وضعیت ${upstreamRes.status} پاسخ داد.`,
        data: {
          ok: upstreamRes.ok,
          status: upstreamRes.status,
          statusText: upstreamRes.statusText,
          durationMs,
          headers: responseHeaders,
          body: parsedBody,
        },
        errors: [],
      },
      { status: 200 }
    );
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    if (err?.name === 'AbortError') {
      return NextResponse.json(
        {
          success: false,
          message: 'زمان انتظار برای پاسخ سرویس Map.ir به پایان رسید (Timeout).',
          data: {
            ok: false,
            status: 504,
            statusText: 'Gateway Timeout',
            durationMs,
            headers: {},
            body: { error: 'Request timed out' },
          },
          errors: ['upstream_timeout'],
        },
        { status: 504 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'خطا در برقراری ارتباط شبکه‌ای با سرویس Map.ir.',
        data: {
          ok: false,
          status: 502,
          statusText: 'Bad Gateway',
          durationMs,
          headers: {},
          body: { error: 'Network error while contacting upstream service' },
        },
        errors: ['upstream_network_error'],
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
