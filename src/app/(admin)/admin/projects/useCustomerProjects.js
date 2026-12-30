'use client';

import { useEffect, useState } from 'react';
import { getTehranGregorianDateString } from '@/lib/jalali';

export function useCustomerProjects(code, customer) {
  const [today, setToday] = useState(getTehranGregorianDateString);
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const params = new URLSearchParams();
  if (code != null) params.set('code', code);
  if (customer) params.set('customer', customer);
  const url = '/api/sales/projects?' + params;
  const refresh = () => setVersion(n => n + 1);

  useEffect(() => {
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
        const json = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok || !json.success) setResult({ url, error: json.message || 'خطا در دریافت پروژه‌ها' });
        else setResult({ url, projects: json.data.projects });
      } catch {
        if (!controller.signal.aborted) setResult({ url, error: 'ارتباط با سرور برقرار نشد.' });
      }
    }
    load();
    return () => controller.abort();
  }, [url, version, today]);

  return { today, refresh, ...(result?.url === url ? result : { loading: true }) };
}
