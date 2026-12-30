'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SubscriptionModal } from '@/components/sales/CustomerSubscriptionSection';
import Button from '@/components/ui/Button';
import { projectPlanOptions } from '@/lib/customer-projects';
import { formatJalaliDate } from '@/lib/sales-utils';
import { accountTypeLabel } from '@/lib/account-types';

function dateTime(value) {
  if (!value) return null;
  const time = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date(value));
  return <bdi dir="ltr">{formatJalaliDate(value)} · {time}</bdi>;
}

function Field({ label, children }) {
  return <div className="min-w-0">
    <dt className="mb-1.5 text-xs text-slate-500">{label}</dt>
    <dd className="break-words text-sm font-medium">{children || <span className="font-normal text-slate-500">ثبت نشده</span>}</dd>
  </div>;
}

export default function ProjectSummary({ project, today, refresh }) {
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const canWrite = Boolean(project.planOptions);
  const canChange = project.subscriptionId && (!project.start || project.start <= today);
  const renew = projectPlanOptions(project.planOptions || [], project, 'renewal');
  const upgrades = projectPlanOptions(project.planOptions || [], project, 'plan_change');
  function open(mode, plans) {
    setNotice('');
    setDialog({ mode, plans, active: { id: project.subscriptionId, planId: project.planId, endDate: project.endDate } });
  }
  return <>
    <section className="rounded-2xl bg-white p-5 space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">اطلاعات کاربر</h2>
        {project.sourceUserId && <Link className="text-sm text-brand-700" href={'/admin/sales/mapir?user=' + encodeURIComponent(project.sourceUserId)}>
          همهٔ پروژه‌های این کاربر در مپ
        </Link>}
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="نام مشتری">{project.name}</Field>
        <Field label="نوع حساب">{accountTypeLabel(project.accountType)}</Field>
        <Field label="شناسهٔ کاربر">{project.sourceUserId}</Field>
        <Field label="ایمیل">{project.email}</Field>
        <Field label="شماره موبایل">{project.mobile}</Field>
        <Field label="سازمان">{project.org}</Field>
      </dl>
      {project.description && <p className="break-words border-t border-line pt-3 text-xs leading-6 text-slate-600">
        توضیحات مشتری · {project.description}
      </p>}
    </section>
    <section className="rounded-2xl bg-white p-5 space-y-4">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2 className="font-semibold">طرح‌های فعال و رزرو</h2>
        {canWrite && <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={!canChange || !renew.length} onClick={() => open('renewal', renew)}>تمدید</Button>
          <Button size="sm" disabled={!canChange || !upgrades.length} onClick={() => open('plan_change', upgrades)}>ارتقای پلن</Button>
        </div>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
          <h3 className="text-sm font-semibold text-brand-700">طرح فعلی · {project.plan || 'بدون پلن'}</h3>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="تاریخ شروع">{dateTime(project.startDate)}</Field>
            <Field label="تاریخ اعتبار">{dateTime(project.endDate)}</Field>
          </dl>
        </div>
        <div className="rounded-xl border border-line p-4">
          <h3 className="text-sm font-semibold">طرح رزرو</h3>
          <p className="mt-4 text-sm leading-7 text-slate-500">اطلاعات پلن رزرو و تاریخ اعتبار آن در داده‌های فعلی مشتری موجود نیست.</p>
        </div>
      </div>
      {canWrite && !canChange && <p className="text-xs text-slate-600">برای ثبت یا بررسی اشتراک به پروندهٔ مشتری مراجعه کنید.</p>}
      {canWrite && canChange && !upgrades.length && <p className="text-xs text-slate-600">پلن فعالی با سقف روزانهٔ بالاتر برای ارتقا پیدا نشد.</p>}
      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {dialog && canWrite && <SubscriptionModal mode={dialog.mode} customerId={project.id} projectToday={today}
        activeSubscription={dialog.active} plans={dialog.plans} onClose={() => setDialog(null)}
        onSaved={() => { setNotice('تغییر اشتراک در پروندهٔ مشتری ثبت شد.'); refresh(); }} />}
    </section>
  </>;
}
