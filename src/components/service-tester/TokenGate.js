'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';

export default function TokenGate({ initialToken = '', onConfirm }) {
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setError('لطفاً توکن API کاربر را وارد کنید.');
      return;
    }
    setError('');
    onConfirm(trimmed);
  };

  const handleClear = () => {
    setTokenInput('');
    setError('');
    setShowToken(false);
  };

  return (
    <div className="max-w-xl mx-auto py-8 sm:py-12">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#1e3a5f]/10 text-[#1e3a5f] flex items-center justify-center shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">تست سرویس‌های Map.ir</h1>
            <p className="text-sm text-gray-500 mt-1">
              برای بررسی و تست سرویس‌ها، توکن API کاربر را وارد کنید. هر کاربر یک توکن واحد برای تمام سرویس‌های Map.ir دارد.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="map-api-token" className="text-sm font-medium text-gray-700">
              توکن API کاربر (Token)
              <span className="text-red-500 mr-1">*</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="map-api-token"
                type={showToken ? 'text' : 'password'}
                value={tokenInput}
                onChange={(e) => {
                  setTokenInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder="توکن کاربر را اینجا وارد کنید..."
                autoComplete="off"
                spellCheck={false}
                dir="ltr"
                className={`w-full pl-20 pr-3 py-2.5 rounded-lg border text-sm font-mono transition-colors focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] focus:border-transparent ${
                  error ? 'border-red-400 bg-red-50' : 'border-gray-300 bg-white hover:border-gray-400'
                }`}
              />
              <div className="absolute left-2 flex items-center gap-1">
                {tokenInput && (
                  <button
                    type="button"
                    onClick={handleClear}
                    title="پاک کردن توکن"
                    aria-label="پاک کردن توکن"
                    className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  title={showToken ? 'مخفی کردن توکن' : 'نمایش توکن'}
                  aria-label={showToken ? 'مخفی کردن توکن' : 'نمایش توکن'}
                  className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  {showToken ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            {error && <p className="text-xs text-red-600 mt-0.5">{error}</p>}
          </div>

          <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 flex items-start gap-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <p className="text-xs text-amber-800 leading-relaxed">
              توکن واردشده فقط به صورت موقت در حافظه همین صفحه نگهداری می‌شود و در مرورگر، کوکی یا دیتابیس ذخیره نخواهد شد. با بروزرسانی (Refresh) یا بستن صفحه، توکن مجدداً درخواست می‌شود.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button type="submit" size="lg" className="flex-1">
              ادامه و مشاهده سرویس‌ها
            </Button>
            {tokenInput && (
              <Button type="button" variant="secondary" size="lg" onClick={handleClear}>
                پاک کردن
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
