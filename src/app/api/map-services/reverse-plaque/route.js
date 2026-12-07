import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import { validateAndBuildReversePlaqueRequest } from '@/lib/reverse-validation';

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'reverse-plaque');
  if (prepared.error) {
    return prepared.error;
  }

  const { token, baseUrl, params } = prepared;
  const validation = validateAndBuildReversePlaqueRequest(params);
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی سرویس Reverse Geocoding with Plaque نامعتبر هستند.',
      Object.values(validation.errors),
      400
    );
  }

  const targetUrl = `${baseUrl}${validation.resolvedPath}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MAP_IR_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'x-api-key': token,
      },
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
          ? 'درخواست Reverse Geocoding with Plaque با موفقیت انجام شد.'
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
          message: 'زمان انتظار برای پاسخ سرویس Reverse Geocoding with Plaque به پایان رسید (Timeout).',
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
