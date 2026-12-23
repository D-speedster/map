'use client';

import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';
import { formatFullJalaliDate } from '@/lib/sales-utils';
import { ThemePicker } from './PanelTheme';

export default function Header({ title, onMenuClick, period }) {
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const dismiss = (event) => {
      if (!menuRef.current?.contains(event.target)) setDropdownOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [dropdownOpen]);

  return (
    <header className="py-6 flex items-center flex-wrap justify-between gap-3 relative z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
          aria-label="باز کردن منو"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          <p className="text-xs text-slate-600 mt-1.5" suppressHydrationWarning>
            {formatFullJalaliDate(new Date())}
          </p>
          </div>
      </div>

      <div className="flex items-center gap-3">
        {period && <nav aria-label="بازه گزارش" className="bg-white border border-slate-200 rounded-lg p-1 flex text-xs">
          {[[1, 'امروز'], [7, '۷ روز'], [30, '۳۰ روز']].map(([days, label]) =>
            <Link key={days} href={'/admin?days=' + days} aria-current={period === days ? 'true' : undefined}
              className={'px-3 py-1.5 rounded-md ' + (period === days ? 'bg-brand-100 text-brand-700 font-semibold' : 'text-slate-500 hover:bg-slate-50')}>{label}</Link>
          )}
        </nav>}
      <div ref={menuRef} className="relative">
        <button
          ref={triggerRef}
          aria-label="تنظیمات حساب و تم پنل"
          aria-expanded={dropdownOpen}
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2 px-2 py-1 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
        >
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
            <span className="text-white text-sm font-semibold">
              {session?.user?.fullName?.[0] || 'A'}
            </span>
          </div>
          <span className="text-sm font-medium text-slate-700 hidden sm:block">
            {session?.user?.fullName || 'مدیر'}
          </span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {dropdownOpen && (
          <div className="absolute left-0 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden bg-white rounded-xl shadow-lg border border-slate-100 py-1 z-50">
            <div className="px-4 py-2 border-b border-slate-100">
              <p className="text-sm font-medium text-slate-800">{session?.user?.fullName}</p>
              <p className="text-xs text-slate-500 break-all">{session?.user?.email}</p>
            </div>
            <ThemePicker />
            <button
              onClick={() => { setDropdownOpen(false); signOut({ callbackUrl: '/login' }); }}
              className="w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
            >
              خروج از حساب
            </button>
          </div>
        )}
      </div>
      </div>
    </header>
  );
}
