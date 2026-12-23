'use client';

import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

function formatByteSize(bytes) {
  if (bytes === null || bytes === undefined) return '--';
  if (bytes < 1024) return `${bytes} بایت`;
  return `${(bytes / 1024).toFixed(2)} کیلوبایت`;
}

export default function GoogleTilesViewer({ loading, result, errorMessage }) {
  const statusVariant = !result ? 'default' : result.ok ? 'success' : 'danger';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">نمایشگر کاشی Google Maps Tile</h4>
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
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-slate-200">خروجی کاشی (PNG 256×256)</span>
            {result?.layerLabel && (
              <span className="text-xs bg-slate-700 text-slate-200 px-2 py-0.5 rounded">
                {result.layerLabel}
              </span>
            )}
            {result?.z !== undefined && (
              <span className="text-xs font-mono bg-slate-700 text-sky-300 px-2 py-0.5 rounded" dir="ltr">
                z/x/y: {result.z}/{result.x}/{result.y}
              </span>
            )}
          </div>
          {result?.objectUrl && (
            <div className="flex items-center gap-2">
              <a
                href={result.objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs bg-brand-600 hover:bg-brand-700 text-white transition-colors"
              >
                باز کردن تصویر
              </a>
              <a
                href={result.objectUrl}
                download={`google-tile-${result.layerId}-${result.z}-${result.x}-${result.y}.png`}
                className="px-2.5 py-1 rounded-md text-xs bg-emerald-700 hover:bg-emerald-600 text-white transition-colors"
              >
                دانلود PNG
              </a>
            </div>
          )}
        </div>

        <div className="p-5 min-h-[300px] flex flex-col items-center justify-center gap-3">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-slate-300">
              <LoadingSpinner size="md" />
              <span className="text-xs">در حال دریافت کاشی PNG از سرویس Map.ir...</span>
            </div>
          ) : result?.objectUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.objectUrl}
                alt={`Google Tile ${result.layerLabel || ''} (${result.z}/${result.x}/${result.y})`}
                width={256}
                height={256}
                className="w-[256px] h-[256px] rounded-lg bg-white border border-slate-700 object-none"
              />
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
                <span dir="ltr" className="font-mono">
                  256 × 256 px
                </span>
                <span>حجم: {formatByteSize(result.byteLength)}</span>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400 text-center leading-relaxed">
              پس از ارسال درخواست معتبر، کاشی PNG با اندازه اصلی 256×256 در این بخش نمایش داده می‌شود.
            </p>
          )}
        </div>

        {/* Attribution Slot (no fabricated logo assets) */}
        <div className="px-3 py-2 bg-slate-800/80 border-t border-slate-700 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>Attribution / Logo: محل درج لوگو و کپی‌رایت رسمی Map.ir و Google</span>
          <span className="font-mono text-xs text-slate-500" dir="ltr">
            © Map.ir / Google Tiles
          </span>
        </div>
      </div>
    </div>
  );
}
