'use client';

import { useEffect, useState } from 'react';
import VectorTilePreview from './VectorTilePreview';
import Badge from '@/components/ui/Badge';
import JsonTreeViewer from './JsonTreeViewer';
import SearchResultsSummary from './SearchResultsSummary';
import ReversePlaqueSummary from './ReversePlaqueSummary';
import PlacesSummary from './PlacesSummary';
import TspSummary from './TspSummary';
import CvrpSummary from './CvrpSummary';
import GeofenceSummary from './GeofenceSummary';
import RouteSummary from './RouteSummary';
import MatchSummary from './MatchSummary';

function formatByteSize(bytes) {
  if (bytes === null || bytes === undefined) return '--';
  if (bytes < 1024) return `${bytes} بایت`;
  const kb = (bytes / 1024).toFixed(2);
  return `${kb} کیلوبایت (${bytes} بایت)`;
}

function isSolidTile(image) {
  const { naturalWidth: width, naturalHeight: height } = image;
  if (!width || !height || width * height > 1024 * 1024) return false;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.drawImage(image, 0, 0);
  const pixels = new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
  return pixels.every(pixel => pixel === pixels[0]);
}

export default function ResponseViewer({
  responseData,
  errorMessage,
  isSearchService = false,
  isReversePlaqueService = false,
  isPlacesService = false,
  isTspService = false,
  isCvrpService = false,
  isGeofenceService = false,
  geofenceMode = null,
  isRouteService = false,
  isMatchService = false,
}) {
  const [activeTab, setActiveTab] = useState('body');
  const [copied, setCopied] = useState(false);
  const [expandSignal, setExpandSignal] = useState(null);
  const [imageBlobUrl, setImageBlobUrl] = useState(null);
  const [imageDimensions, setImageDimensions] = useState(null);

  useEffect(() => {
    setImageDimensions(null);
    if (responseData?.responseKind !== 'image' || !responseData?.base64Data) {
      setImageBlobUrl(null);
      return undefined;
    }

    let objectUrl = null;
    try {
      const binaryString = window.atob(responseData.base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i += 1) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: responseData.contentType || 'image/png' });
      objectUrl = URL.createObjectURL(blob);
      setImageBlobUrl(objectUrl);
    } catch {
      setImageBlobUrl(null);
    }

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [responseData]);

  const responseKind = responseData?.responseKind || (responseData?.body !== undefined ? 'json' : null);
  const isImage = responseKind === 'image';
  const isBinary = responseKind === 'protobuf' || responseKind === 'binary';
  const isText = responseKind === 'text';

  const hasJsonBody =
    !isImage &&
    !isBinary &&
    !isText &&
    responseData &&
    responseData.body !== undefined &&
    responseData.body !== null;

  const formattedJsonBody = hasJsonBody
    ? typeof responseData.body === 'string'
      ? responseData.body
      : JSON.stringify(responseData.body, null, 2)
    : '';

  const copyPayload = hasJsonBody
    ? formattedJsonBody
    : isText
    ? responseData?.textBody || ''
    : isBinary
    ? responseData?.hexPreview || ''
    : '';

  const headerEntries = responseData?.headers ? Object.entries(responseData.headers) : [];

  const handleCopy = async () => {
    if (!copyPayload || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(copyPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // عدم دسترسی به Clipboard بدون خطا مدیریت می‌شود
    }
  };

  const statusBadgeVariant = !responseData
    ? 'default'
    : responseData.ok
    ? 'success'
    : 'danger';

  const bodyTabLabel = isImage
    ? 'پیش‌نمایش تصویر'
    : isBinary
    ? (responseData.vectorPreview ? 'کاشی برداری (PBF)' : 'داده باینری (PBF / Hex)')
    : isText
    ? 'پاسخ متنی'
    : 'Body (JSON)';

  return (
    <div className="space-y-4">
      {/* Status & Timing Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">نمایشگر پاسخ (Response Viewer)</h4>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {responseData && (
            <Badge variant={statusBadgeVariant}>
              {responseData.ok ? 'موفق' : 'ناموفق'}
            </Badge>
          )}
          <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
            <span className="text-slate-500">وضعیت HTTP:</span>
            <span className="font-mono font-semibold text-slate-700" dir="ltr">
              {responseData?.status ?? '--'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
            <span className="text-slate-500">زمان پاسخ:</span>
            <span className="font-mono font-semibold text-slate-700" dir="ltr">
              {responseData?.durationMs != null ? `${responseData.durationMs} ms` : '--'}
            </span>
          </div>
          {responseData?.contentType && (
            <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
              <span className="text-slate-500">Content-Type:</span>
              <span className="font-mono font-semibold text-slate-700" dir="ltr">
                {responseData.contentType}
              </span>
            </div>
          )}
        </div>
      </div>

      {responseData?.tileLocation && (
        <div className="text-xs text-slate-600 flex gap-2 flex-wrap">
          <span>کاشی دریافت‌شده</span>
          <bdi dir="ltr">{responseData.tileLocation.label} · Z/X/Y = {responseData.tileLocation.z}/{responseData.tileLocation.x}/{responseData.tileLocation.y}</bdi>
          <bdi dir="ltr">({responseData.tileLocation.lat.toFixed(4)}, {responseData.tileLocation.lon.toFixed(4)})</bdi>
        </div>
      )}
      {responseData?.gridsetFallback && (
        <p className="text-xs text-brand-700">
          سرویس <bdi>EPSG:3857</bdi> را نپذیرفت. نتیجهٔ تلاش دوم با <bdi>EPSG:900913</bdi> نمایش داده می‌شود.
        </p>
      )}

      {/* Readable Error Banner */}
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Search Results Summary (only when applicable & safe) */}
      {isSearchService && hasJsonBody && <SearchResultsSummary body={responseData.body} />}

      {/* Reverse Plaque Summary (only when applicable & safe) */}
      {isReversePlaqueService && hasJsonBody && <ReversePlaqueSummary body={responseData.body} />}

      {/* Places Summary (only when applicable & safe) */}
      {isPlacesService && hasJsonBody && <PlacesSummary body={responseData.body} />}

      {/* TSP Summary (only when applicable & safe) */}
      {isTspService && hasJsonBody && <TspSummary body={responseData.body} />}

      {/* CVRP Summary (only when applicable & safe) */}
      {isCvrpService && hasJsonBody && <CvrpSummary body={responseData.body} />}

      {/* Route Summary (only when applicable & safe) */}
      {isRouteService && hasJsonBody && <RouteSummary body={responseData.body} />}

      {/* Match Summary (only when applicable & safe) */}
      {isMatchService && hasJsonBody && <MatchSummary body={responseData.body} />}

      {/* Geofence Summary (stages upload vs boundaries lookup) */}
      {isGeofenceService && responseData && (
        <GeofenceSummary
          body={responseData.body}
          status={responseData.status}
          ok={responseData.ok}
          mode={geofenceMode}
        />
      )}

      {/* Tabs & Content Viewer */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-900 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-800 border-b border-slate-700">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('body')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'body'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              {bodyTabLabel}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('headers')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'headers'
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              Headers {headerEntries.length > 0 ? `(${headerEntries.length})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab === 'body' && hasJsonBody && typeof responseData.body === 'object' && (
              <>
                <button
                  type="button"
                  onClick={() => setExpandSignal(true)}
                  className="px-2 py-1 rounded text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                >
                  باز کردن همه
                </button>
                <button
                  type="button"
                  onClick={() => setExpandSignal(false)}
                  className="px-2 py-1 rounded text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                >
                  بستن همه
                </button>
              </>
            )}

            {activeTab === 'body' && isImage && imageBlobUrl && (
              <a
                href={imageBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-brand-600 hover:bg-brand-700 text-white transition-colors"
              >
                باز کردن تصویر در اندازه اصلی
              </a>
            )}

            {!isImage && (
              <button
                type="button"
                disabled={!copyPayload}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                {copied ? 'کپی شد' : isBinary ? 'کپی Hex' : 'کپی JSON'}
              </button>
            )}
          </div>
        </div>

        <div className="p-4 min-h-[240px] max-h-[420px] overflow-auto">
          {activeTab === 'body' ? (
            isImage ? (
              <div className="flex flex-col items-center justify-center gap-3 py-2">
                {imageBlobUrl ? (
                  <div className="bg-slate-800 border border-slate-700 rounded-lg p-2 inline-flex">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageBlobUrl}
                      alt="خروجی کاشی نقشه"
                      onLoad={(e) =>
                        setImageDimensions({
                          width: e.currentTarget.naturalWidth,
                          height: e.currentTarget.naturalHeight,
                          solid: responseData.tileLocation && isSolidTile(e.currentTarget),
                        })
                      }
                      className="max-w-full max-h-[300px] rounded object-contain bg-white"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-red-300">خطا در ساخت پیش‌نمایش تصویر.</p>
                )}
                {imageDimensions?.solid && (
                  <p className="text-xs text-amber-200 leading-6 text-center" dir="rtl">
                    خود تصویر دریافتی تک‌رنگ است. برای مقایسه، «نمونهٔ مرکز تهران» را در روش Raster XYZ ارسال کنید.
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                  <span>حجم: {formatByteSize(responseData?.byteLength)}</span>
                  {imageDimensions && (
                    <span dir="ltr" className="font-mono">
                      {imageDimensions.width} × {imageDimensions.height} px
                    </span>
                  )}
                </div>
              </div>
            ) : isBinary ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-slate-800/80 px-3 py-2 rounded-lg">
                  <span>
                    نوع داده: <strong className="text-sky-300">{responseKind === 'protobuf' ? 'Protobuf (PBF)' : 'باینری'}</strong>
                  </span>
                  <span>حجم پاسخ: {formatByteSize(responseData?.byteLength)}</span>
                </div>
                {responseData.vectorPreview && <VectorTilePreview preview={responseData.vectorPreview} />}
                {responseData?.hexPreview ? (
                  <details open={!responseData.vectorPreview} className="space-y-1.5">
                    <summary className="cursor-pointer text-xs text-slate-400">
                      {responseData.hexTruncated
                        ? 'پیش‌نمایش هگز (۲۵۶ بایت اول):'
                        : 'پیش‌نمایش هگز کامل:'}
                    </summary>
                    <pre
                      dir="ltr"
                      className="text-xs font-mono text-amber-200 leading-relaxed whitespace-pre-wrap break-all bg-slate-950/60 p-3 rounded-lg border border-slate-800"
                    >
                      {responseData.hexPreview}
                    </pre>
                  </details>
                ) : (
                  <p className="text-xs text-slate-400">داده باینری خالی دریافت شد.</p>
                )}
              </div>
            ) : isText ? (
              <pre
                dir="ltr"
                className="text-xs font-mono text-slate-200 leading-relaxed whitespace-pre-wrap break-words"
              >
                {responseData?.textBody || 'پاسخ متنی خالی دریافت شد.'}
              </pre>
            ) : hasJsonBody ? (
              typeof responseData.body === 'object' ? (
                <JsonTreeViewer data={responseData.body} expandAllState={expandSignal} />
              ) : (
                <pre className="text-xs font-mono text-emerald-300 leading-relaxed" dir="ltr">
                  {formattedJsonBody}
                </pre>
              )
            ) : (
              <div className="h-[200px] flex flex-col items-center justify-center text-center text-slate-400 px-4">
                <p className="text-xs leading-relaxed">
                  هنوز درخواستی ارسال نشده است. پس از ارسال درخواست، خروجی در این بخش نمایش داده می‌شود.
                </p>
              </div>
            )
          ) : headerEntries.length > 0 ? (
            <div className="space-y-1.5 font-mono text-xs" dir="ltr">
              {headerEntries.map(([key, val]) => (
                <div key={key} className="flex gap-2 border-b border-slate-800 pb-1">
                  <span className="text-sky-300 shrink-0">{key}:</span>
                  <span className="text-slate-300 break-all">{val}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-[200px] flex flex-col items-center justify-center text-center text-slate-400 px-4">
              <p className="text-xs">
                سربرگ‌های پاسخ (Response Headers) پس از اجرای درخواست در این بخش نمایش داده می‌شوند.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
