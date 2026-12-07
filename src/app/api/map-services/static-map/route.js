import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import { validateAndBuildStaticMapRequest } from '@/lib/static-map-validation';

const STATIC_MAP_TIMEOUT_MS = 30000;

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'static-map');
  if (prepared.error) {
    return prepared.error;
  }

  const { token, baseUrl, params } = prepared;
  const validation = validateAndBuildStaticMapRequest(params);
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی سرویس Static Map نامعتبر هستند.',
      Object.values(validation.errors),
      400
    );
  }

  const targetUrl = `${baseUrl}${validation.resolvedPath}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), STATIC_MAP_TIMEOUT_MS);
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

    const headersDurationMs = Date.now() - startedAt;
    const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
    const safeHeaders = extractSafeResponseHeaders(upstreamRes.headers);

    const isNonImageError =
      !upstreamRes.ok ||
      contentType.includes('application/json') ||
      contentType.startsWith('text/');

    if (isNonImageError) {
      const rawText = await upstreamRes.text();
      const totalDurationMs = Date.now() - startedAt;
      let parsedBody = null;
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText);
        } catch {
          parsedBody = { rawText: rawText.slice(0, 2000) };
        }
      }

      const status = upstreamRes.ok ? 502 : upstreamRes.status;
      return NextResponse.json(
        {
          success: false,
          message: upstreamRes.ok
            ? 'پاسخ دریافتی از سرویس Static Map تصویر معتبر نیست.'
            : `سرویس Static Map با کد وضعیت ${upstreamRes.status} پاسخ داد.`,
          data: {
            ok: false,
            status,
            durationMs: totalDurationMs,
            headersDurationMs,
            headers: safeHeaders,
            body: parsedBody,
          },
          errors: ['upstream_error'],
        },
        {
          status,
          headers: { 'X-Response-Time-Ms': String(totalDurationMs) },
        }
      );
    }

    const arrayBuffer = await upstreamRes.arrayBuffer();
    const totalDurationMs = Date.now() - startedAt;
    const bufferDurationMs = totalDurationMs - headersDurationMs;

    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'تصویر دریافتی از سرویس Static Map خالی است.',
          data: {
            ok: false,
            status: 502,
            durationMs: totalDurationMs,
            headersDurationMs,
            bufferDurationMs,
          },
          errors: ['empty_image_response'],
        },
        {
          status: 502,
          headers: { 'X-Response-Time-Ms': String(totalDurationMs) },
        }
      );
    }

    const responseHeaders = new Headers();
    Object.entries(safeHeaders).forEach(([key, val]) => {
      const lower = key.toLowerCase();
      if (lower !== 'content-type' && lower !== 'content-length' && lower !== 'content-encoding') {
        responseHeaders.set(key, val);
      }
    });
    responseHeaders.set('Content-Type', 'image/png');
    responseHeaders.set('Content-Length', String(arrayBuffer.byteLength));
    responseHeaders.set('Cache-Control', 'no-store');
    responseHeaders.set('X-Response-Time-Ms', String(totalDurationMs));

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err) {
    const totalDurationMs = Date.now() - startedAt;
    if (err?.name === 'AbortError') {
      return NextResponse.json(
        {
          success: false,
          message: 'زمان انتظار برای دریافت تصویر Static Map به پایان رسید (Timeout).',
          data: {
            ok: false,
            status: 504,
            durationMs: totalDurationMs,
          },
          errors: ['upstream_timeout'],
        },
        {
          status: 504,
          headers: { 'X-Response-Time-Ms': String(totalDurationMs) },
        }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'خطا در برقراری ارتباط شبکه‌ای با سرویس Map.ir.',
        data: {
          ok: false,
          status: 502,
          durationMs: totalDurationMs,
        },
        errors: ['upstream_network_error'],
      },
      {
        status: 502,
        headers: { 'X-Response-Time-Ms': String(totalDurationMs) },
      }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
