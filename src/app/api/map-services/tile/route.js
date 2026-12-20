import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import { tileLocation, validateAndBuildTileRequest } from '@/lib/tile-validation';
import { getTileImagePayload } from '@/lib/tile-image';
import { gridsetFallback, tileServiceError, vectorPreview } from '@/lib/tile-preview';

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

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MAP_IR_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const requestTile = async path => {
      const response = await fetch(baseUrl + path, {
        method: 'GET',
        headers: { 'x-api-key': token },
        signal: controller.signal,
        cache: 'no-store',
      });
      if (Number(response.headers.get('content-length')) > MAX_TILE_RESPONSE_BYTES) {
        await response.body?.cancel();
        return null;
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      return buffer.length > MAX_TILE_RESPONSE_BYTES ? null : { response, buffer };
    };

    let result = await requestTile(validation.resolvedPath);
    const alternate = result && gridsetFallback(validation.resolvedPath, result.buffer);
    if (alternate) result = await requestTile(alternate);
    if (!result) {
      return errorResponse(
        'حجم پاسخ دریافتی از سرویس بیش از حد مجاز (۵ مگابایت) است.',
        ['response_too_large'],
        413
      );
    }
    const { response: upstreamRes, buffer } = result;
    const durationMs = Date.now() - startedAt;
    const byteLength = buffer.length;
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
      gridsetFallback: Boolean(alternate),
      tileLocation: tileLocation(params),
    };

    const serviceError = tileServiceError(buffer);
    const image = !serviceError && getTileImagePayload(buffer, contentType);
    if (serviceError) {
      payload.ok = false;
      payload.responseKind = 'text';
      payload.textBody = serviceError.detail;
    } else if (image) {
      Object.assign(payload, image);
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
      if (upstreamRes.ok) payload.vectorPreview = vectorPreview(buffer);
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
        success: payload.ok,
        message: serviceError?.message || (payload.ok
          ? 'درخواست Tile با موفقیت انجام شد.'
          : `سرویس با کد وضعیت ${upstreamRes.status} پاسخ داد.`),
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
