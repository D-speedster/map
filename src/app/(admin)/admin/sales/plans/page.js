'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/sales-utils';

const fa = (n) => new Intl.NumberFormat('fa-IR').format(n || 0);
const EMPTY_FORM = { name: '', durationDays: '', price: '', description: '' };

const FILTERS = [
  { key: 'active', label: 'فعال' },
  { key: 'all', label: 'همه' },
  { key: 'unused', label: 'بدون اشتراک' },
  { key: 'used', label: 'دارای اشتراک' },
  { key: 'inactive', label: 'غیرفعال' },
  { key: 'mapir', label: 'از Map.ir' },
  { key: 'manual', label: 'دستی' },
];

function PlanEditModal({ plan, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: plan.name || '',
    durationDays: plan.durationDays ?? '',
    price: plan.price ?? '',
    description: plan.description || '',
    isActive: !!plan.isActive,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/sales/plans/${plan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'خطا در ویرایش پلن');
      onSaved(json.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog title="ویرایش پلن" onClose={onClose} busy={loading}>
      <form onSubmit={submit} className="space-y-4">
        {plan.sourceId && (
          <p className="text-xs bg-amber-50 text-amber-800 border border-amber-200 rounded-lg p-2.5 leading-6">
            این پلن از Map.ir آمده است. در ورود بعدی، نام، قیمت و وضعیت فعال بودن دوباره از Map.ir خوانده و جایگزین می‌شود.
          </p>
        )}
        <Input label="نام پلن" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="مدت پیش‌فرض (روز)"
            type="number"
            value={form.durationDays}
            onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))}
          />
          <Input
            label="مبلغ پایه (تومان)"
            type="number"
            value={form.price}
            onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
          />
        </div>
        <Input
          label="توضیحات"
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
          />
          فعال (در فرم ثبت اشتراک قابل انتخاب باشد)
        </label>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            انصراف
          </Button>
          <Button type="submit" loading={loading}>
            ذخیره
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function PlanDeleteModal({ plans, allPlans, onClose, onDone }) {
  const ids = plans.map((p) => p.id);
  const totalSubs = plans.reduce((n, p) => n + (p.subscriptionCount || 0), 0);
  const fromMapir = plans.filter((p) => p.sourceId).length;
  const targets = allPlans.filter((p) => !ids.includes(p.id));
  const [targetPlanId, setTargetPlanId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [details, setDetails] = useState([]);

  const submit = async () => {
    if (totalSubs > 0 && !targetPlanId) {
      setError('این پلن‌ها اشتراک دارند؛ پلن مقصد را انتخاب کنید.');
      return;
    }
    setLoading(true);
    setError('');
    setDetails([]);
    try {
      const res = await fetch('/api/sales/plans/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, targetPlanId: targetPlanId || null }),
      });
      const json = await res.json();
      if (!json.success) {
        setDetails(json.errors || []);
        throw new Error(json.message || 'خطا در حذف پلن');
      }
      onDone(json.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog title={`حذف ${fa(plans.length)} پلن`} onClose={onClose} busy={loading}>
      <div className="space-y-4">
        <ul className="text-sm text-slate-700 max-h-40 overflow-y-auto border border-slate-100 rounded-lg divide-y divide-slate-50">
          {plans.map((p) => (
            <li key={p.id} className="px-3 py-1.5 flex justify-between">
              <span>{p.name}</span>
              <span className="text-xs text-slate-500">{fa(p.subscriptionCount)} اشتراک</span>
            </li>
          ))}
        </ul>

        {totalSubs > 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-slate-700 leading-6">
              {fa(totalSubs)} اشتراک به این پلن‌ها وصل است. این اشتراک‌ها حذف نمی‌شوند و به پلن مقصد منتقل می‌شوند:
            </p>
            <select
              aria-label="پلن مقصد"
              value={targetPlanId}
              onChange={(e) => setTargetPlanId(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="">— انتخاب پلن مقصد —</option>
              {targets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.isActive ? '' : ' (غیرفعال)'}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="text-sm text-slate-600">این پلن‌ها هیچ اشتراکی ندارند.</p>
        )}

        {fromMapir > 0 && (
          <p className="text-xs bg-brand-50 text-brand-800 border border-brand-200 rounded-lg p-2.5 leading-6">
            {fa(fromMapir)} پلن از Map.ir آمده است. در ورودهای بعدی این پلن‌ها دوباره ساخته نمی‌شوند و
            اشتراک‌هایشان {targetPlanId ? 'به پلن مقصد' : 'بدون پلن'} ثبت می‌شوند.
          </p>
        )}

        {error && (
          <div className="text-xs text-red-600 space-y-1">
            <p>{error}</p>
            {details.map((d) => (
              <p key={d}>• {d}</p>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            انصراف
          </Button>
          <Button variant="danger" loading={loading} onClick={submit}>
            حذف{targetPlanId ? ' و انتقال اشتراک‌ها' : ''}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export default function PlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [selected, setSelected] = useState(new Set());
  const [editPlan, setEditPlan] = useState(null);
  const [deleteList, setDeleteList] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/sales/plans', { cache: 'no-store' });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'خطا در دریافت پلن‌ها');
      setPlans(json.data?.plans || []);
      setSelected(new Set());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      if (q && !`${p.name} ${p.description || ''} ${p.sourceId || ''}`.toLowerCase().includes(q)) return false;
      switch (filter) {
        case 'active':
          return p.isActive;
        case 'unused':
          return !p.subscriptionCount;
        case 'used':
          return p.subscriptionCount > 0;
        case 'inactive':
          return !p.isActive;
        case 'mapir':
          return !!p.sourceId;
        case 'manual':
          return !p.sourceId;
        default:
          return true;
      }
    });
  }, [plans, search, filter]);

  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p.id));
  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) visible.forEach((p) => next.delete(p.id));
      else visible.forEach((p) => next.add(p.id));
      return next;
    });
  };
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const done = (msg) => {
    setEditPlan(null);
    setDeleteList(null);
    setNotice(msg || '');
    load();
  };

  const create = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError('');
    try {
      const res = await fetch('/api/sales/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'خطا در ایجاد پلن');
      setForm(EMPTY_FORM);
      setAdding(false);
      done(json.message);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const stats = useMemo(
    () => ({
      active: plans.filter((p) => p.isActive).length,
      unused: plans.filter((p) => !p.subscriptionCount).length,
      inactive: plans.filter((p) => !p.isActive).length,
      mapir: plans.filter((p) => p.sourceId && p.isActive).length,
    }),
    [plans]
  );

  return (
    <AdminLayout title="مدیریت پلن‌ها">
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ['پلن‌های فعال', stats.active],
            ['بدون اشتراک', stats.unused],
            ['غیرفعال', stats.inactive],
            ['فعال از Map.ir', stats.mapir],
          ].map(([label, value]) => (
            <div key={label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-xl font-semibold text-slate-900 mt-1">{fa(value)}</p>
            </div>
          ))}
        </div>

        {adding && <form onSubmit={create} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-3">
          <p className="text-sm font-semibold text-slate-800">افزودن پلن جدید</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input
              label="نام پلن"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
              autoFocus
              placeholder="مثال: سازمانی"
            />
            <Input
              label="مدت پیش‌فرض (روز)"
              type="number"
              value={form.durationDays}
              onChange={(e) => setForm((p) => ({ ...p, durationDays: e.target.value }))}
              placeholder="۳۶۵"
            />
            <Input
              label="مبلغ پایه (تومان)"
              type="number"
              value={form.price}
              onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              placeholder="اختیاری"
            />
            <Input
              label="توضیحات"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="اختیاری"
            />
          </div>
          {createError && <p className="text-xs text-red-600">{createError}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={creating}>
              ثبت پلن
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setAdding(false); setCreateError(''); }}>
              انصراف
            </Button>
          </div>
        </form>}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => { setSelected(new Set()); setFilter(f.key); }}
                  className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-medium ${
                    filter === f.key ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجوی نام پلن…"
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm w-56"
              />
              <Button
                variant="danger"
                size="sm"
                disabled={selected.size === 0}
                onClick={() => setDeleteList(plans.filter((p) => selected.has(p.id)))}
              >
                حذف انتخاب‌شده‌ها ({fa(selected.size)})
              </Button>
              {!adding && <Button size="sm" onClick={() => setAdding(true)}>+ پلن جدید</Button>}
            </div>
          </div>

          {notice && (
            <p className="text-sm bg-green-50 text-green-800 border border-green-200 rounded-lg px-3 py-2">{notice}</p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="overflow-x-auto border border-slate-100 rounded-xl">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="w-10">
                    <label className="flex justify-center p-3">
                      <input type="checkbox" aria-label="انتخاب همه پلن‌ها" checked={allVisibleSelected} onChange={toggleAll} />
                    </label>
                  </th>
                  <th className="p-3 text-right">نام پلن</th>
                  <th className="p-3 text-right">منبع</th>
                  <th className="p-3 text-right">مبلغ</th>
                  <th className="p-3 text-right">مدت</th>
                  <th className="p-3 text-right">اشتراک‌ها (فعال / کل)</th>
                  <th className="p-3 text-right">وضعیت</th>
                  <th className="p-3 text-right">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-500">
                      در حال بارگذاری…
                    </td>
                  </tr>
                ) : visible.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-500">
                      پلنی پیدا نشد.
                    </td>
                  </tr>
                ) : (
                  visible.map((p) => (
                    <tr key={p.id} className={selected.has(p.id) ? 'bg-red-50/40' : 'hover:bg-slate-50'}>
                      <td>
                        <label className="flex justify-center p-3">
                          <input type="checkbox" aria-label={`انتخاب پلن ${p.name}`} checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                        </label>
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-slate-800">{p.name}</p>
                        {p.description && <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>}
                      </td>
                      <td className="p-3">
                        {p.sourceId ? (
                          <Badge variant="info">Map.ir #{p.sourceId}</Badge>
                        ) : (
                          <Badge variant="default">دستی</Badge>
                        )}
                      </td>
                      <td className="p-3 text-slate-700">{formatCurrency(p.price)}</td>
                      <td className="p-3 text-slate-700">{p.durationDays ? `${fa(p.durationDays)} روز` : '—'}</td>
                      <td className="p-3 text-slate-700">
                        {fa(p.activeSubscriptionCount)} / {fa(p.subscriptionCount)}
                      </td>
                      <td className="p-3">
                        <Badge variant={p.isActive ? 'success' : 'default'}>{p.isActive ? 'فعال' : 'غیرفعال'}</Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setEditPlan(p)}>
                            ویرایش
                          </Button>
                          <Button variant="danger-subtle" size="sm" onClick={() => setDeleteList([p])}>
                            حذف
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editPlan && <PlanEditModal plan={editPlan} onClose={() => setEditPlan(null)} onSaved={done} />}
      {deleteList && (
        <PlanDeleteModal plans={deleteList} allPlans={plans} onClose={() => setDeleteList(null)} onDone={done} />
      )}
    </AdminLayout>
  );
}
