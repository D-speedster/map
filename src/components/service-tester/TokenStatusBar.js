'use client';

import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { maskToken } from '@/data/mapServices';

export default function TokenStatusBar({ token, selectedService, onChangeToken, onClearToken }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-sm font-semibold text-gray-800">وضعیت توکن:</span>
            <Badge variant="success">توکن فعال</Badge>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5">
            <span className="text-xs text-gray-500">توکن فعلی:</span>
            <code className="text-xs font-mono text-gray-800 select-none" dir="ltr">
              {maskToken(token)}
            </code>
          </div>

          {selectedService && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">سرویس انتخاب‌شده:</span>
              <Badge variant="primary">
                {selectedService.faName} ({selectedService.enName})
              </Badge>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onChangeToken}>
            تغییر توکن
          </Button>
          <Button variant="ghost" size="sm" onClick={onClearToken} className="text-red-600 hover:bg-red-50">
            پاک کردن توکن
          </Button>
        </div>
      </div>
    </div>
  );
}
