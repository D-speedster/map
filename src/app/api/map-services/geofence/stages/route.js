import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/api-response';
import { MAP_IR_TIMEOUT_MS } from '@/config/mapApi';
import { extractSafeResponseHeaders, prepareMapIrProxyRequest } from '@/lib/map-proxy';
import { validateGeoJsonForGeofence } from '@/lib/geofence-validation';

export async function POST(request) {
  const prepared = await prepareMapIrProxyRequest(request, 'geofence');
  if (prepared.error) {
    return prepared.error;
  }

  const { token, baseUrl, formData } = prepared;
  if (!formData) {
    return errorResponse(
      'برای بارگذاری نواحی، ارسال درخواست به‌صورت multipart/form-data الزامی است.',
      ['missing_multipart_body'],
      400
    );
  }

  const file = formData.get('polygons');
  if (!file || typeof file === 'string' || typeof file.text !== 'function' || file.size === 0) {
    return errorResponse(
      'فایل GeoJSON در فیلد polygons انتخاب نشده یا خالی است.',
      ['missing_polygons_file'],
      400
    );
  }

  let rawFileText;
  let parsedGeoJson;
  try {
    rawFileText = await file.text();
    parsedGeoJson = JSON.parse(rawFileText);
  } catch {
    return errorResponse(
      'فایل انتخاب‌شده JSON معتبر نیست.',
      ['invalid_geojson_json'],
      400
    );
  }

  const geoValidation = validateGeoJsonForGeofence(parsedGeoJson);
  if (!geoValidation.isValid) {
    return errorResponse(geoValidation.error, ['invalid_geojson_structure'], 400);
  }

  const upstreamForm = new FormData();
  upstreamForm.append('polygons', file, file.name || 'polygons.geojson');

  const targetUrl = `${baseUrl}/geofence/stages/`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MAP_IR_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'x-api-key': token,
      },
      body: upstreamForm,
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
          ? 'بارگذاری نواحی Geofence با موفقیت انجام شد.'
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
          message: 'زمان انتظار برای پاسخ سرویس Geofence به پایان رسید (Timeout).',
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
