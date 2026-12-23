'use client';

import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { toPersianDigits } from '@/lib/jalali';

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
        setError(`نام کاربری یا رمز عبور اشتباه است. (تلاش ${toPersianDigits(newAttempts)} از ${toPersianDigits(MAX_ATTEMPTS)})`);
      }
    } else {
      setAttempts(0);
      router.push('/admin');
      router.refresh();
    }
  };

  return (
    <div className="panel-shell min-h-screen flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-2xl border border-line shadow-sm w-full max-w-md p-8">
        <div className="text-center mb-8">
          <img src="/map-logo.svg" alt="مپ" width="170" height="60" className="mx-auto mb-5" />
          <h1 className="text-2xl font-semibold text-slate-900">پنل مدیریت Map.ir</h1>
          <p className="text-slate-500 mt-1 text-sm">برای ادامه وارد شوید</p>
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
              حساب موقتاً قفل شده است. {toPersianDigits(lockRemaining)} ثانیه صبر کنید.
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
