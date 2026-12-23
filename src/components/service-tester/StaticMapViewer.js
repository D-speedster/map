'use client';

import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

function formatByteSize(bytes) {
  if (bytes === null || bytes === undefined) return '--';
  if (bytes < 1024) return `${bytes} بایت`;
  return `${(bytes / 1024).toFixed(2)} کیلوبایت`;
}

export default function StaticMapViewer({ loading, result, errorMessage }) {
  const statusVariant = !result ? 'default' : result.ok ? 'success' : 'danger';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">نمایشگر تصویر Static Map</h4>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {result && (
            <Badge variant={statusVariant}>{result.ok ? 'موفق' : 'ناموفق'}</Badge>
          )}
          <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
            <span className="text-slate-500">وضعیت HTTP:</span>
            <span className="font-mono font-semibold text-slate-700" dir="ltr">
              {result?.status ?? '--'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
            <span className="text-slate-500">زمان پاسخ:</span>
            <span className="font-mono font-semibold text-slate-700" dir="ltr">
              {result?.durationMs != null ? `${result.durationMs} ms` : '--'}
            </span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-900 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-800 border-b border-slate-700">
          <span className="text-xs font-medium text-slate-200">خروجی تصویر (PNG)</span>
          {result?.objectUrl && (
            <div className="flex items-center gap-2">
              <a
                href={result.objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs bg-brand-600 hover:bg-brand-700 text-white transition-colors"
              >
                باز کردن در اندازه اصلی
              </a>
              <a
                href={result.objectUrl}
                download={`static-map-${result.width}x${result.height}.png`}
                className="px-2.5 py-1 rounded-md text-xs bg-emerald-700 hover:bg-emerald-600 text-white transition-colors"
              >
                دانلود PNG
              </a>
            </div>
          )}
        </div>

        <div className="p-4 min-h-[260px] flex flex-col items-center justify-center">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-slate-300">
              <LoadingSpinner size="md" />
              <span className="text-xs">در حال دریافت تصویر از سرویس Map.ir...</span>
            </div>
          ) : result?.objectUrl ? (
            <div className="flex flex-col items-center gap-3 w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.objectUrl}
                alt="کروکی نقشه Static Map"
                style={{ aspectRatio: `${result.width} / ${result.height}` }}
                className="max-w-full max-h-[400px] object-contain rounded-lg bg-white border border-slate-700"
              />
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                <span dir="ltr" className="font-mono">
                  {result.width} × {result.height} px
                </span>
                <span>حجم: {formatByteSize(result.byteLength)}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 text-center leading-relaxed">
              پس از ارسال درخواست معتبر، تصویر PNG خروجی در این بخش نمایش داده می‌شود.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
