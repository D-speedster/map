import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { canAccess } from '@/lib/access';
import { prisma } from '@/lib/prisma';
import { getDashboard } from '@/lib/dashboard';
import AdminLayout from '@/components/layout/AdminLayout';

const fa = (n) => n.toLocaleString('fa-IR');

function ActivityChart({ bars }) {
  const max = Math.max(...bars.map((b) => b.customers + b.subscriptions));
  return (
    <section className="report-card col-span-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2>کاربران و اشتراک‌های ثبت‌شده</h2>
        <div className="flex gap-3 text-xs text-slate-500">
          <span><i className="inline-block w-2.5 h-2.5 rounded-sm ml-1 bg-brand-500" />کاربر</span>
          <span><i className="inline-block w-2.5 h-2.5 rounded-sm ml-1 bg-[var(--chart-secondary)]" />اشتراک</span>
        </div>
      </div>
      <div className="report-plot mt-6" dir="ltr">
        {max === 0 ? <p className="m-auto text-sm text-slate-500">در این بازه ثبت جدیدی وجود ندارد</p> :
          bars.map((b) => {
            const description = b.label + ' | ' + fa(b.customers) + ' کاربر، ' + fa(b.subscriptions) + ' اشتراک';
            return <div key={b.label} title={description} role="img" aria-label={description}>
              {!!b.customers && <span style={{ height: b.customers / max * 95 + '%' }} />}
              {!!b.subscriptions && <span style={{ height: b.subscriptions / max * 95 + '%' }} />}
            </div>;
          })}
      </div>
      <div dir="ltr" className="flex justify-between mt-3">
        {[0, Math.floor(bars.length / 2), bars.length - 1].map((i) => <small dir="rtl" key={i}>{bars[i].label}</small>)}
      </div>
    </section>
  );
}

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
          ['کاربران', d.customers, fa(d.created) + ' کاربر جدید در ' + period, 'text-emerald-700'],
          ['اشتراک‌های فعال', d.activeCount, fa(d.subscriptions) + ' ثبت جدید در ' + period, 'text-emerald-700'],
          ['پلن‌های فعال', d.plans, 'پلن‌های قابل انتخاب', 'text-slate-500'],
          ['پرداخت‌های در انتظار', d.pending, d.pending ? 'نیاز به بررسی پرداخت' : 'پرداخت معوقی در صف نیست', d.pending ? 'text-orange-600' : 'text-slate-500'],
        ].map(([label, total, text, color]) => (
          <section className="report-card metric col-span-2" key={label}>
            <p className="text-[13px] text-slate-500">{label}</p>
            <p className="text-3xl font-bold my-2">{fa(total)}</p>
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
