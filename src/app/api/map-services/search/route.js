import { NextResponse } from 'next/server';
import { prepareMapIrProxyRequest, extractSafeResponseHeaders } from '@/lib/map-proxy';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { validateAndBuildSearchPayload } from '@/lib/search-validation';

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'search');
  if (prepared.error) return prepared.error;
  const { token, baseUrl, params } = prepared;
  const validation = validateAndBuildSearchPayload(params);
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی نامعتبر هستند.',
      Object.values(validation.errors),
      400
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

    const responseHeaders = extractSafeResponseHeaders(upstreamRes.headers);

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
