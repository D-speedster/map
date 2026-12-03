'use client';

import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

function ServiceModal({ service, categories, onClose, onSaved }) {
  const [form, setForm] = useState(
    service
      ? { name: service.name, description: service.description || '', categoryId: service.categoryId }
      : { name: '', slug: '', description: '', categoryId: categories[0]?.id || '' }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const autoSlug = (name) => name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  const handleNameChange = (e) => {
    const name = e.target.value;
    setForm((p) => ({ ...p, name, ...(!service && !p._slugEdited ? { slug: autoSlug(name) } : {}) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const url = service ? `/api/services/${service.id}` : '/api/services';
      const method = service ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-gray-900">{service ? 'ویرایش سرویس' : 'سرویس جدید'}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="نام سرویس" name="name" value={form.name} onChange={handleNameChange} required placeholder="نام سرویس" />
          {!service && (
            <Input
              label="Slug"
              name="slug"
              value={form.slug}
              onChange={(e) => { setForm((p) => ({ ...p, slug: e.target.value, _slugEdited: true })); }}
              required
              placeholder="service-slug"
            />
          )}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">دسته‌بندی <span className="text-red-500">*</span></label>
            <select
              name="categoryId"
              value={form.categoryId}
              onChange={handleChange}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              required
            >
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">توضیحات</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={3}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] resize-none"
              placeholder="توضیحات سرویس (اختیاری)"
            />
          </div>
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">{service ? 'ذخیره تغییرات' : 'ایجاد سرویس'}</Button>
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">انصراف</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterCategory) params.set('categoryId', filterCategory);
      const res = await fetch(`/api/services?${params}`);
      const data = await res.json();
      setServices(data.data?.services || []);
      setCategories(data.data?.categories || []);
    } catch {
      setError('خطا در بارگذاری داده‌ها');
    } finally {
      setLoading(false);
    }
  }, [search, filterCategory]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleStatus = async (service) => {
    try {
      const res = await fetch(`/api/services/${service.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !service.isActive }),
      });
      const data = await res.json();
      if (data.success) fetchData();
    } catch {
      setError('خطا در تغییر وضعیت');
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('fa-IR');

  return (
    <AdminLayout title="مدیریت سرویس‌ها">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex gap-3 w-full sm:w-auto">
            <Input
              placeholder="جستجو در سرویس‌ها..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-64"
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] bg-white"
            >
              <option value="">همه دسته‌ها</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <Button onClick={() => setModal({ type: 'create' })}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            سرویس جدید
          </Button>
        </div>

        {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="py-16"><LoadingSpinner className="" /></div>
          ) : services.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
              <p className="text-sm">سرویسی یافت نشد</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-right px-6 py-3 font-medium text-gray-600">نام سرویس</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">دسته‌بندی</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">وضعیت</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">تاریخ ایجاد</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {services.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900">{s.name}</td>
                      <td className="px-6 py-4"><Badge variant="info">{s.category?.name || '—'}</Badge></td>
                      <td className="px-6 py-4">
                        <Badge variant={s.isActive ? 'success' : 'danger'}>
                          {s.isActive ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-gray-500">{formatDate(s.createdAt)}</td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'edit', service: s })}>ویرایش</Button>
                          <Button size="sm" variant={s.isActive ? 'danger' : 'success'} onClick={() => toggleStatus(s)}>
                            {s.isActive ? 'غیرفعال' : 'فعال'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modal && (
        <ServiceModal
          service={modal.type === 'edit' ? modal.service : null}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={fetchData}
        />
      )}
    </AdminLayout>
  );
}
