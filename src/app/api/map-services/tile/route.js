import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import { validateAndBuildTileRequest } from '@/lib/tile-validation';

const MAX_TILE_RESPONSE_BYTES = 5 * 1024 * 1024; // 5 MB
const HEX_PREVIEW_BYTES = 256;

function buildHexPreview(buffer) {
  const slice = buffer.subarray(0, HEX_PREVIEW_BYTES);
  const parts = [];
  for (let i = 0; i < slice.length; i += 1) {
    parts.push(slice[i].toString(16).padStart(2, '0'));
  }
  return {
    hexPreview: parts.join(' '),
    hexTruncated: buffer.length > HEX_PREVIEW_BYTES,
  };
}

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'tile');
  if (prepared.error) {
    return prepared.error;
  }

  const { token, baseUrl, params } = prepared;
  const validation = validateAndBuildTileRequest(params);
  if (!validation.isValid) {
    return errorResponse(
      'پارامترهای ورودی Tile نامعتبر هستند.',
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
    const contentLengthHeader = Number(upstreamRes.headers.get('content-length') || 0);
    if (contentLengthHeader > MAX_TILE_RESPONSE_BYTES) {
      return errorResponse(
        'حجم پاسخ دریافتی از سرویس بیش از حد مجاز (۵ مگابایت) است.',
        ['response_too_large'],
        413
      );
    }

    const arrayBuffer = await upstreamRes.arrayBuffer();
    const byteLength = arrayBuffer.byteLength;
    if (byteLength > MAX_TILE_RESPONSE_BYTES) {
      return errorResponse(
        'حجم پاسخ دریافتی از سرویس بیش از حد مجاز (۵ مگابایت) است.',
        ['response_too_large'],
        413
      );
    }

    const buffer = Buffer.from(arrayBuffer);
    const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
    const responseHeaders = extractSafeResponseHeaders(upstreamRes.headers);

    const payload = {
      ok: upstreamRes.ok,
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      durationMs,
      contentType: upstreamRes.headers.get('content-type') || 'application/octet-stream',
      byteLength,
      headers: responseHeaders,
    };

    if (contentType.startsWith('image/')) {
      payload.responseKind = 'image';
      payload.base64Data = buffer.toString('base64');
    } else if (
      contentType.includes('protobuf') ||
      contentType.includes('octet-stream') ||
      (validation.methodConfig?.group === 'Vector' &&
        upstreamRes.ok &&
        !contentType.includes('json') &&
        !contentType.startsWith('text/') &&
        !contentType.includes('xml') &&
        !contentType.includes('html'))
    ) {
      const hex = buildHexPreview(buffer);
      payload.responseKind = 'protobuf';
      payload.hexPreview = hex.hexPreview;
      payload.hexTruncated = hex.hexTruncated;
    } else {
      const text = buffer.toString('utf8');
      let parsedJson = null;
      let isJson = false;
      if (text.trim().length > 0) {
        try {
          parsedJson = JSON.parse(text);
          isJson = true;
        } catch {
          isJson = false;
        }
      }

      if (isJson) {
        payload.responseKind = 'json';
        payload.body = parsedJson;
      } else if (
        contentType.startsWith('text/') ||
        contentType.includes('xml') ||
        contentType.includes('html') ||
        contentType.includes('json')
      ) {
        payload.responseKind = 'text';
        payload.textBody = text.slice(0, 50000);
      } else {
        const hex = buildHexPreview(buffer);
        payload.responseKind = 'binary';
        payload.hexPreview = hex.hexPreview;
        payload.hexTruncated = hex.hexTruncated;
      }
    }

    return NextResponse.json(
      {
        success: upstreamRes.ok,
        message: upstreamRes.ok
          ? 'درخواست Tile با موفقیت انجام شد.'
          : `سرویس با کد وضعیت ${upstreamRes.status} پاسخ داد.`,
        data: payload,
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
          message: 'زمان انتظار برای پاسخ سرویس Tile به پایان رسید (Timeout).',
          data: {
            ok: false,
            status: 504,
            statusText: 'Gateway Timeout',
            durationMs,
            headers: {},
            responseKind: 'json',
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
          responseKind: 'json',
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
