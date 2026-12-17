'use client';

import { useCallback, useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function AdminLayout({ children, title, period }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const open = useCallback(() => setSidebarOpen(true), []);
  const close = useCallback(() => setSidebarOpen(false), []);
  return (
    <div className="panel-shell relative flex h-dvh overflow-hidden" dir="rtl">
      <Sidebar isOpen={sidebarOpen} onClose={close} onOpen={open} />
      <div className="relative min-w-0 flex-1 overflow-y-auto px-4 sm:px-7 lg:px-8 pb-8">
        <div className="max-w-[1550px] mx-auto">
          <Header title={title} onMenuClick={open} period={period} />
          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
