'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import TicketList from '@/components/support/TicketList';
import TicketConversation from '@/components/support/TicketConversation';
import TicketDetails from '@/components/support/TicketDetails';
import NewTicketDialog from '@/components/support/NewTicketDialog';
import { api, fa, focusRing } from '@/components/support/shared';

const DEFAULT_FILTERS = { view: 'active', q: '', assignee: '', priority: '', category: '', sort: 'activity' };
const POLL_MS = 45000;

const KPIS = [
  { key: 'active', label: 'فعال', apply: { view: 'active', assignee: '', priority: '' } },
  { key: 'unassigned', label: 'بدون مسئول', apply: { view: 'active', assignee: 'none', priority: '' } },
  { key: 'overdue', label: 'مهلت گذشته', apply: { view: 'overdue', assignee: '', priority: '' }, alert: true },
  { key: 'urgent', label: 'فوری', apply: { view: 'active', assignee: '', priority: 'urgent' }, alert: true },
  { key: 'mine', label: 'تیکت‌های من', apply: { view: 'active', assignee: 'me', priority: '' } },
];

function isKpiActive(kpi, filters) {
  return Object.entries(kpi.apply).every(([k, v]) => filters[k] === v);
}

function SupportInbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlTicket = Number(searchParams.get('ticket')) || null;
  const newFor = searchParams.get('newFor');

  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedQ, setDebouncedQ] = useState('');
  const [list, setList] = useState({ tickets: [], counts: null, page: 1, totalPages: 1 });
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [selected, setSelected] = useState(urlTicket);
  const [ticket, setTicket] = useState(null);
  const [ticketError, setTicketError] = useState('');
  const [saving, setSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [mobileView, setMobileView] = useState(urlTicket ? 'ticket' : 'list');
  const [newOpen, setNewOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState(null);
  const [announce, setAnnounce] = useState('');
  const headingRef = useRef(null);
  const listRequest = useRef(0);

  const say = useCallback((msg) => {
    setAnnounce('');
    setTimeout(() => setAnnounce(msg), 30);
  }, []);

  /* ---------- داده‌ها ---------- */
  useEffect(() => {
    api('/api/support/meta')
      .then((json) => setMeta(json.data))
      .catch((err) => setListError(err.message));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(filters.q), 300);
    return () => clearTimeout(t);
  }, [filters.q]);

  const loadList = useCallback(
    async ({ page = 1, append = false, silent = false } = {}) => {
      const reqId = ++listRequest.current;
      if (!silent) setListLoading(true);
      try {
        const params = new URLSearchParams({ view: filters.view, sort: filters.sort, page: String(page) });
        if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
        if (filters.assignee) params.set('assignee', filters.assignee);
        if (filters.priority) params.set('priority', filters.priority);
        if (filters.category) params.set('category', filters.category);
        const json = await api(`/api/support/tickets?${params}`);
        if (reqId !== listRequest.current) return;
        const { tickets, counts, pagination } = json.data;
        setList((prev) => ({
          tickets: append ? [...prev.tickets, ...tickets.filter((t) => !prev.tickets.some((p) => p.id === t.id))] : tickets,
          counts,
          page: pagination.page,
          totalPages: pagination.totalPages,
        }));
        setListError('');
      } catch (err) {
        if (reqId === listRequest.current) setListError(err.message);
      } finally {
        if (reqId === listRequest.current) setListLoading(false);
      }
    },
    [filters.view, filters.sort, filters.assignee, filters.priority, filters.category, debouncedQ]
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  const loadTicket = useCallback(async (number, { silent = false } = {}) => {
    if (!number) {
      setTicket(null);
      return;
    }
    if (!silent) setTicketError('');
    try {
      const json = await api(`/api/support/tickets/${number}`);
      setTicket(json.data.ticket);
    } catch (err) {
      if (!silent) {
        setTicket(null);
        setTicketError(err.message);
      }
    }
  }, []);

  useEffect(() => {
    loadTicket(selected);
  }, [selected, loadTicket]);

  // همگام با نشانی صفحه (دکمه‌ی بازگشت مرورگر و لینک تیکت‌های دیگر)
  useEffect(() => {
    if (urlTicket && urlTicket !== selected) {
      setDetailsOpen(false);
      setSelected(urlTicket);
      setMobileView('ticket');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTicket]);

  // روی صفحه‌ی بزرگ اولین تیکت خودکار باز شود
  useEffect(() => {
    if (!selected && list.tickets.length && window.matchMedia('(min-width: 1280px)').matches) {
      setSelected(list.tickets[0].number);
    }
  }, [selected, list.tickets]);

  // تازه‌سازی دوره‌ای و هنگام برگشت به صفحه
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      loadList({ silent: true });
      if (selected) loadTicket(selected, { silent: true });
    };
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [loadList, loadTicket, selected]);

  // ثبت تیکت برای یک مشتری از صفحه‌ی مشتری: /admin/support?newFor=<customerId>
  useEffect(() => {
    if (!newFor) return;
    api(`/api/support/customers?id=${encodeURIComponent(newFor)}`)
      .then((json) => {
        setNewCustomer(json.data.customers[0] || null);
        setNewOpen(true);
      })
      .catch(() => setNewOpen(true));
  }, [newFor]);

  /* ---------- رفتارها ---------- */
  const select = useCallback(
    (number) => {
      setSelected(number);
      setMobileView('ticket');
      setDetailsOpen(false);
      router.replace(`/admin/support?ticket=${number}`, { scroll: false });
      setTimeout(() => headingRef.current?.focus(), 120);
    },
    [router]
  );

  const afterChange = (updated, message) => {
    setTicket(updated);
    if (message) say(message);
    loadList({ silent: true });
  };

  const patch = async (data) => {
    if (!ticket) return;
    setTicketError('');
    setSaving(true);
    try {
      const json = await api(`/api/support/tickets/${ticket.number}`, { method: 'PATCH', body: data });
      afterChange(json.data.ticket, json.message);
    } catch (err) {
      say(err.message);
      setTicketError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const created = (t, message) => {
    setNewOpen(false);
    setNewCustomer(null);
    say(message);
    setFilters((f) => ({ ...DEFAULT_FILTERS, sort: f.sort }));
    loadList();
    select(t.number);
  };

  const counts = list.counts;
  const canWrite = !!meta?.canWrite;

  return (
    <>
      <p className="sr-only" aria-live="polite" role="status">
        {announce}
      </p>

      <div className={`mb-4 flex-wrap items-center justify-between gap-3 ${mobileView === 'ticket' ? 'hidden xl:flex' : 'flex'}`}>
        <div role="group" aria-label="دسترسی سریع به تیکت‌ها" className="flex flex-wrap gap-1.5">
          {KPIS.map((kpi) => {
            const value = counts?.[kpi.key];
            const pressed = isKpiActive(kpi, filters);
            const alert = kpi.alert && value > 0;
            return (
              <button
                key={kpi.key}
                aria-pressed={pressed}
                onClick={() => {
                  setFilters((f) => ({ ...f, ...kpi.apply }));
                  setMobileView('list');
                }}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${focusRing} ${
                  pressed ? 'border-brand-600 bg-brand-100 text-brand-700 font-semibold' : 'border-line bg-white hover:border-brand-200'
                }`}
              >
                {kpi.label}
                <span className={`rounded-md px-1.5 py-0.5 font-semibold ${alert ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-700'}`}>
                  {value == null ? '—' : fa(value)}
                </span>
              </button>
            );
          })}
        </div>
        {canWrite && (
          <Button onClick={() => setNewOpen(true)}>
            <span aria-hidden="true" className="ml-1 text-lg leading-none">
              +
            </span>
            تیکت جدید
          </Button>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[350px_minmax(0,1fr)]">
        <TicketList
          tickets={list.tickets}
          counts={counts}
          filters={filters}
          setFilters={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          selectedNumber={selected}
          onSelect={select}
          loading={listLoading}
          error={listError}
          hasMore={list.page < list.totalPages}
          onLoadMore={() => loadList({ page: list.page + 1, append: true })}
          meta={meta}
          hidden={mobileView === 'ticket'}
        />

        <div className={`min-w-0 ${mobileView === 'list' ? 'hidden xl:block' : ''}`}>
          {ticket ? (
            <>
              <TicketConversation
                ticket={ticket}
                canWrite={canWrite}
                onChanged={afterChange}
                onPatch={patch}
                onBack={() => {
                  setMobileView('list');
                  router.replace('/admin/support', { scroll: false });
                }}
                onToggleDetails={() => setDetailsOpen(true)}
                detailsOpen={detailsOpen}
                headingRef={headingRef}
              />
              <TicketDetails ticket={ticket} meta={meta} canWrite={canWrite} onPatch={patch} saving={saving} error={ticketError} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
            </>
          ) : (
            <div className="grid min-h-[50dvh] place-items-center rounded-2xl border border-dashed border-brand-200 bg-white p-8 text-center xl:h-[calc(100dvh-175px)]">
              <div className="max-w-sm space-y-3">
                {ticketError ? (
                  <p role="alert" className="text-sm text-red-700">
                    {ticketError}
                  </p>
                ) : counts && counts.all === 0 ? (
                  <>
                    <p className="font-semibold text-slate-800">هنوز تیکتی ثبت نشده است</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-600">برای دیدن گفت‌وگو، یک تیکت را از فهرست انتخاب کنید.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {canWrite && (
        <NewTicketDialog
          open={newOpen}
          meta={meta}
          initialCustomer={newCustomer}
          onClose={() => {
            setNewOpen(false);
            setNewCustomer(null);
            if (newFor) router.replace('/admin/support', { scroll: false });
          }}
          onCreated={created}
        />
      )}
    </>
  );
}

export default function SupportPage() {
  return (
    <AdminLayout title="پشتیبانی">
      <Suspense fallback={<p className="py-10 text-center text-sm text-slate-500">در حال بارگذاری…</p>}>
        <SupportInbox />
      </Suspense>
    </AdminLayout>
  );
}
