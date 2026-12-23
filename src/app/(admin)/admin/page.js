import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { canAccess } from '@/lib/access';
import { prisma } from '@/lib/prisma';
import { getDashboard } from '@/lib/dashboard';
import ActivityChart from '@/components/dashboard/ActivityChart';
import AdminLayout from '@/components/layout/AdminLayout';

const fa = (n) => n.toLocaleString('fa-IR');

export default async function DashboardPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  const days = [1, 7, 30].includes(Number(searchParams.days)) ? Number(searchParams.days) : 7;
  if (!canAccess(session?.user, 'sales')) {
    return <AdminLayout title="داشبورد">
      <section className="report-card space-y-4">
        <h2>خوش آمدید، {session?.user?.fullName}</h2>
        <Link className="block" href="/admin/service-tester">تست سرویس‌های Map.ir ←</Link>
        {canAccess(session?.user, 'users') && <Link href="/admin/users">مدیریت دسترسی‌ها ←</Link>}
      </section>
    </AdminLayout>;
  }
  const d = await getDashboard(prisma, days);
  const period = days === 1 ? 'امروز' : fa(days) + ' روز اخیر';
  return (
    <AdminLayout title="داشبورد" period={days}>
      <div className="report-grid">
        {[
          ['مشتریان', d.customers, fa(d.created) + ' مشتری جدید در ' + period, 'text-emerald-700'],
          ['اشتراک‌های فعال', d.activeCount, fa(d.subscriptions) + ' ثبت جدید در ' + period, 'text-emerald-700'],
          ['پلن‌های فعال', d.plans, 'پلن‌های قابل انتخاب', 'text-slate-500'],
          ['پرداخت‌های در انتظار', d.pending, d.pending ? 'نیاز به بررسی پرداخت' : 'پرداخت معوقی در صف نیست', d.pending ? 'text-orange-700' : 'text-slate-500'],
        ].map(([label, total, text, color]) => (
          <section className="report-card metric col-span-2" key={label}>
            <p className="text-[13px] text-slate-500">{label}</p>
            <p className="text-3xl font-semibold my-2">{fa(total)}</p>
            <p className={'text-xs ' + color}>{text}</p>
          </section>
        ))}
        <ActivityChart bars={d.bars} />
        <section className="report-card col-span-3">
          <div className="flex justify-between items-center mb-3">
            <h2>پلن‌های پرکاربرد</h2><Link href="/admin/sales/plans">همه پلن‌ها</Link>
          </div>
          {d.top.map((p) => <div key={p.id} className="report-row">
            <div className="truncate">{p.name}</div>
            <small className="whitespace-nowrap">{fa(p.count)} اشتراک فعال</small>
          </div>)}
          {!d.top.length && <p className="text-center text-sm text-slate-500 py-16">هنوز اشتراک فعالی به پلنی متصل نیست.</p>}
        </section>
      </div>
    </AdminLayout>
  );
}
