'use client';

import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

function UserModal({ user, roles, onClose, onSaved }) {
  const [form, setForm] = useState(
    user
      ? { fullName: user.fullName, email: user.email, roleId: user.roleId, password: '' }
      : { username: '', email: '', fullName: '', password: '', roleId: roles[0]?.id || '' }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const url = user ? `/api/users/${user.id}` : '/api/users';
      const method = user ? 'PUT' : 'POST';
      const body = { ...form };
      if (user && !body.password) delete body.password;
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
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
          <h3 className="text-lg font-bold text-gray-900">{user ? 'ویرایش حساب و دسترسی' : 'ایجاد حساب و تعیین دسترسی'}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!user && (
            <Input label="نام کاربری" name="username" value={form.username} onChange={handleChange} required placeholder="نام کاربری" />
          )}
          <Input label="نام کامل" name="fullName" value={form.fullName} onChange={handleChange} required placeholder="نام و نام خانوادگی" />
          <Input label="ایمیل" type="email" name="email" value={form.email} onChange={handleChange} required placeholder="email@example.com" />
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-gray-700">نقش دسترسی <span className="text-red-500">*</span></label>
            <select
              name="roleId"
              value={form.roleId}
              onChange={handleChange}
              className="w-full px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#4361ef]"
              required
            >
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <Input
            label={user ? 'رمز عبور جدید (اختیاری)' : 'رمز عبور'}
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            required={!user}
            placeholder={user ? 'خالی بگذارید تا تغییر نکند' : 'حداقل ۸ کاراکتر'}
          />
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">{user ? 'ذخیره تغییرات' : 'ایجاد حساب و اعطای دسترسی'}</Button>
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">انصراف</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersRes, rolesRes] = await Promise.all([
        fetch(`/api/users?search=${encodeURIComponent(search)}`),
        fetch('/api/roles'),
      ]);
      const usersData = await usersRes.json();
      if (!usersData.success) {
        setUsers([]);
        setRoles([]);
        setError(usersData.message);
        return;
      }
      setUsers(usersData.data?.users || []);
      if (rolesRes.ok) {
        const rolesData = await rolesRes.json();
        setRoles(rolesData.data?.roles || []);
      }
    } catch {
      setError('خطا در بارگذاری داده‌ها');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleStatus = async (user) => {
    try {
      const res = await fetch(`/api/users/${user.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const data = await res.json();
      if (data.success) fetchData();
      else setError(data.message);
    } catch {
      setError('خطا در تغییر وضعیت');
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString('fa-IR');

  return (
    <AdminLayout title="مدیریت دسترسی‌ها">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="w-full sm:w-72">
            <Input
              placeholder="جست‌وجو با نام، نام کاربری یا ایمیل"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button disabled={!roles.length} onClick={() => setModal({ type: 'create' })}>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            افزودن دسترسی
          </Button>
        </div>

        {error && <div className="bg-red-50 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="py-16"><LoadingSpinner className="" /></div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center text-gray-500">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mx-auto text-gray-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
              </svg>
              <p className="text-sm">حسابی یافت نشد</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-right px-6 py-3 font-medium text-gray-600">نام کامل</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">نام کاربری</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">ایمیل</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">نقش دسترسی</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">وضعیت دسترسی</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">تاریخ ایجاد</th>
                    <th className="text-right px-6 py-3 font-medium text-gray-600">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900">{u.fullName}</td>
                      <td className="px-6 py-4 text-gray-600">{u.username}</td>
                      <td className="px-6 py-4 text-gray-600 direction-ltr text-left">{u.email}</td>
                      <td className="px-6 py-4"><Badge variant="primary">{u.role?.name}</Badge></td>
                      <td className="px-6 py-4">
                        <Badge variant={u.isActive ? 'success' : 'danger'}>
                          {u.isActive ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-gray-500">{formatDate(u.createdAt)}</td>
                      <td className="px-6 py-4">
                        {roles.some((role) => role.id === u.roleId) && <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'edit', user: u })}>ویرایش دسترسی</Button>
                          <Button size="sm" variant={u.isActive ? 'danger-subtle' : 'success-subtle'} onClick={() => toggleStatus(u)}>
                            {u.isActive ? 'قطع دسترسی' : 'فعال‌سازی دسترسی'}
                          </Button>
                        </div>}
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
        <UserModal
          user={modal.type === 'edit' ? modal.user : null}
          roles={roles}
          onClose={() => setModal(null)}
          onSaved={fetchData}
        />
      )}
    </AdminLayout>
  );
}
