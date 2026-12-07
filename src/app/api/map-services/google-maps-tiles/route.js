import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import {
  isPngBuffer,
  validateAndBuildGoogleTileRequest,
} from '@/lib/google-tiles-validation';

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'google-maps-tiles');
  if (prepared.error) {
    return prepared.error;
  }

  const { token, baseUrl, params } = prepared;
  const validation = validateAndBuildGoogleTileRequest(params);
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی سرویس Google Maps Tiles نامعتبر هستند.',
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

    const headersDurationMs = Date.now() - startedAt;
    const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
    const safeHeaders = extractSafeResponseHeaders(upstreamRes.headers);

    const isNonPngResponse =
      !upstreamRes.ok ||
      !contentType.includes('image/png') ||
      contentType.includes('application/json') ||
      contentType.startsWith('text/');

    if (isNonPngResponse) {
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
            ? 'پاسخ دریافتی از سرویس Google Maps Tiles تصویر معتبر PNG نیست.'
            : `سرویس Google Maps Tiles با کد وضعیت ${upstreamRes.status} پاسخ داد.`,
          data: {
            ok: false,
            status,
            durationMs: totalDurationMs,
            headersDurationMs,
            headers: safeHeaders,
            body: parsedBody,
          },
          errors: [upstreamRes.ok ? 'invalid_png_content_type' : 'upstream_error'],
        },
        {
          status,
          headers: { 'X-Response-Time-Ms': String(totalDurationMs) },
        }
      );
    }

    const arrayBuffer = await upstreamRes.arrayBuffer();
    const totalDurationMs = Date.now() - startedAt;
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.byteLength === 0 || !isPngBuffer(buffer)) {
      return NextResponse.json(
        {
          success: false,
          message:
            buffer.byteLength === 0
              ? 'تصویر دریافتی از سرویس Google Maps Tiles خالی است.'
              : 'داده باینری دریافتی ساختار معتبر PNG ندارد.',
          data: {
            ok: false,
            status: 502,
            durationMs: totalDurationMs,
            headersDurationMs,
          },
          errors: [buffer.byteLength === 0 ? 'empty_image_response' : 'invalid_png_signature'],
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
    responseHeaders.set('Content-Length', String(buffer.byteLength));
    responseHeaders.set('Cache-Control', 'no-store');
    responseHeaders.set('X-Response-Time-Ms', String(totalDurationMs));

    return new NextResponse(buffer, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err) {
    const totalDurationMs = Date.now() - startedAt;
    if (err?.name === 'AbortError') {
      return NextResponse.json(
        {
          success: false,
          message: 'زمان انتظار برای پاسخ سرویس Google Maps Tiles به پایان رسید (Timeout).',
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
