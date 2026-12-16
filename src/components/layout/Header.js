'use client';

import Link from 'next/link';
import { signOut, useSession } from 'next-auth/react';
import { useState } from 'react';

export default function Header({ title, onMenuClick, period }) {
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="py-6 flex items-center flex-wrap justify-between gap-3 relative z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          aria-label="باز کردن منو"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{title}</h1>
          <p className="text-xs text-slate-500 mt-1.5" suppressHydrationWarning>
            {new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'full' }).format(new Date())}
          </p>
          </div>
      </div>

      <div className="flex items-center gap-3">
        {period && <nav aria-label="بازه گزارش" className="bg-white border border-slate-200 rounded-lg p-1 flex text-xs">
          {[[1, 'امروز'], [7, '۷ روز'], [30, '۳۰ روز']].map(([days, label]) =>
            <Link key={days} href={'/admin?days=' + days} aria-current={period === days ? 'true' : undefined}
              className={'px-3 py-1.5 rounded-md ' + (period === days ? 'bg-[#edf1ff] text-[#3455e7] font-bold' : 'text-slate-500 hover:bg-slate-50')}>{label}</Link>
          )}
        </nav>}
      <div className="relative">
        <button
          aria-expanded={dropdownOpen}
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2 px-2 py-1 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
        >
          <div className="w-8 h-8 bg-[#4361ef] rounded-lg flex items-center justify-center">
            <span className="text-white text-sm font-bold">
              {session?.user?.fullName?.[0] || 'A'}
            </span>
          </div>
          <span className="text-sm font-medium text-gray-700 hidden sm:block">
            {session?.user?.fullName || 'مدیر'}
          </span>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {dropdownOpen && (
          <div className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50">
            <div className="px-4 py-2 border-b border-gray-100">
              <p className="text-sm font-medium text-gray-800">{session?.user?.fullName}</p>
              <p className="text-xs text-gray-500">{session?.user?.email}</p>
            </div>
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
