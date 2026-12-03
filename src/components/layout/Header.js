'use client';

import { signOut, useSession } from 'next-auth/react';
import { useState } from 'react';

export default function Header({ title, onMenuClick }) {
  const { data: session } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          aria-label="Toggle sidebar"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <h2 className="text-lg font-semibold text-gray-800">{title}</h2>
      </div>

      <div className="relative">
        <button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-100 transition-colors"
        >
          <div className="w-8 h-8 bg-[#1e3a5f] rounded-full flex items-center justify-center">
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
    </header>
  );
}
