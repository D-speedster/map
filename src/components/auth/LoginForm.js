'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Input from '../ui/Input';
import Button from '../ui/Button';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000; // 1 minute

export default function LoginForm() {
  const router = useRouter();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(null);

  const [lockRemaining, setLockRemaining] = useState(0);
  const isLocked = lockedUntil !== null;

  useEffect(() => {
    if (!lockedUntil) return;
    const timer = setInterval(() => {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (remaining > 0) {
        setLockRemaining(remaining);
      } else {
        setLockedUntil(null);
        setLockRemaining(0);
        setAttempts(0);
        setError('');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    if (!form.username.trim() || !form.password) {
      setError('لطفاً نام کاربری و رمز عبور را وارد کنید');
      return;
    }

    setLoading(true);
    setError('');

    let result;
    try {
      result = await signIn('credentials', {
        username: form.username.trim(),
        password: form.password,
        redirect: false,
      });
    } catch {
      setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
      return;
    } finally {
      setLoading(false);
    }

    if (!result || (!result.ok && !result.error)) {
      setError('سرویس ورود پاسخ معتبر نداد. دوباره تلاش کنید.');
      return;
    }
    if (result.error) {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      if (newAttempts >= MAX_ATTEMPTS) {
        setLockRemaining(LOCKOUT_MS / 1000);
        setLockedUntil(Date.now() + LOCKOUT_MS);
        setError(`تعداد تلاش‌های ناموفق زیاد است. ۶۰ ثانیه صبر کنید.`);
      } else {
        setError(`نام کاربری یا رمز عبور اشتباه است. (${newAttempts}/${MAX_ATTEMPTS} تلاش)`);
      }
    } else {
      setAttempts(0);
      router.push('/admin');
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1e3a5f] to-[#2d5a8f] flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[#1e3a5f] rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-9 w-9 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">پنل مدیریت Map.ir</h1>
          <p className="text-gray-500 mt-1 text-sm">برای ادامه وارد شوید</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="نام کاربری یا ایمیل"
            name="username"
            value={form.username}
            onChange={handleChange}
            placeholder="نام کاربری یا ایمیل خود را وارد کنید"
            required
            disabled={isLocked}
          />
          <Input
            label="رمز عبور"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="رمز عبور خود را وارد کنید"
            required
            disabled={isLocked}
          />

          {error && !isLocked && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          {isLocked && (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg text-sm">
              حساب موقتاً قفل شده است. {lockRemaining} ثانیه صبر کنید.
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={isLocked}
            className="w-full mt-2"
          >
            ورود به پنل
          </Button>
        </form>
      </div>
    </div>
  );
}
