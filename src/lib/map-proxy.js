import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { errorResponse, unauthorizedResponse } from '@/lib/api-response';
import { checkRateLimit } from '@/lib/rate-limit';
import { getMapIrBaseUrl } from '@/config/mapApi';

/**
 * احراز هویت نشست ادمین، اعمال Rate Limit، خواندن بدنه JSON و بررسی توکن و Base URL
 */
export async function prepareMapIrProxyRequest(request, ratePrefix) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return { error: unauthorizedResponse() };
  }

  const rateKey = `${ratePrefix}:${session.user?.id || session.user?.username || 'admin'}`;
  const rate = checkRateLimit(rateKey, { windowMs: 60 * 1000, maxRequests: 30 });
  if (!rate.allowed) {
    return {
      error: NextResponse.json(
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
      ),
    };
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();

  let body = null;
  let formData = null;

  if (contentType.includes('multipart/form-data')) {
    try {
      formData = await request.formData();
    } catch {
      return { error: errorResponse('بدنه درخواست multipart معتبر نیست.', ['invalid_multipart'], 400) };
    }
  } else {
    try {
      body = await request.json();
    } catch {
      return { error: errorResponse('بدنه درخواست JSON معتبر نیست.', ['invalid_json'], 400) };
    }
  }

  const rawToken = formData ? formData.get('token') : body?.token;
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    return { error: errorResponse('توکن API برای ارسال درخواست الزامی است.', ['missing_token'], 400) };
  }

  const baseUrl = getMapIrBaseUrl();
  if (!baseUrl) {
    return {
      error: errorResponse(
        'آدرس پایه سرویس (MAP_IR_BASE_URL) در تنظیمات محیطی سرور پیکربندی نشده است.',
        ['missing_base_url'],
        503
      ),
    };
  }

  return { session, token, baseUrl, params: body?.params || {}, formData };
}

export function extractSafeResponseHeaders(headers) {
  const result = {};
  headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie') {
      result[key] = value;
    }
  });
  return result;
}
