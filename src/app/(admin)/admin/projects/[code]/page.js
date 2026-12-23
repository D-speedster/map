'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import Button from '@/components/ui/Button';
import { getTehranGregorianDateString } from '@/lib/jalali';
import { formatJalaliDate } from '@/lib/sales-utils';
import ProjectDialog, { StateBadge, TokenCard } from '../ProjectDialog';
import PlanDialog from '../PlanDialog';
import UsageReports from '../UsageReports';
import InvoiceHistory from '../InvoiceHistory';
import { IssueInvoiceDialog } from '../InvoiceDialogs';
import { daysLeft, plans, projectState, tokenExpiry, tokenState, upgradeOptions, usable } from '../model';
import { cancelReserve, changePlan, removeProject, saveProject, useProject } from '../data';
import '../projects.css';

const fa = (n) => Number(n).toLocaleString('fa-IR');

function Section({ id, title, action, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4 rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <h2 id={`${id}-title`} className="text-sm font-semibold text-slate-900">
          {title}
        </h2>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({ label, children, ltr }) {
  return (
    <div>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900" dir={ltr ? 'ltr' : undefined} style={ltr ? { textAlign: 'right' } : undefined}>
        {children || <span className="font-normal text-slate-500">ثبت نشده</span>}
      </dd>
    </div>
  );
}

function PlanCard({ label, plan, start, expiry, today, tone, children }) {
  const left = expiry ? daysLeft({ expiry }, today) : null;
  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <p className="text-xs text-slate-600">{label}</p>
      {plan ? (
        <>
          <p className="mt-1 text-lg font-semibold text-slate-900">{plan}</p>
          <p className="text-xs text-slate-600">{fa(plans[plan])} درخواست در روز</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {start && (
              <div>
                <dt className="text-slate-600">شروع</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{formatJalaliDate(start)}</dd>
              </div>
            )}
            <div>
              <dt className="text-slate-600">تاریخ اعتبار</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{formatJalaliDate(expiry)}</dd>
            </div>
            {!start && (
              <div>
                <dt className="text-slate-600">باقی‌مانده</dt>
                <dd className={`mt-0.5 font-medium ${left < 0 ? 'text-red-700' : left <= 7 ? 'text-orange-700' : 'text-slate-900'}`}>
                  {left < 0 ? `${fa(-left)} روز گذشته` : left === 0 ? 'امروز تمام می‌شود' : `${fa(left)} روز`}
                </dd>
              </div>
            )}
          </dl>
        </>
      ) : (
        <p className="mt-1 text-sm text-slate-500">طرح رزروی ثبت نشده است.</p>
      )}
      {children}
    </div>
  );
}

export default function ProjectDetailsPage() {
  const { code } = useParams();
  const router = useRouter();
  const [today, setToday] = useState(getTehranGregorianDateString);
  const project = useProject(code, today);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setToday(getTehranGregorianDateString()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (!project) {
    return (
      <AdminLayout title="جزئیات پروژه">
        <div className="rounded-2xl border border-line bg-white p-10 text-center">
          <p className="text-sm text-slate-700">پروژه‌ای با کد <bdi>#{code}</bdi> پیدا نشد.</p>
          <Link href="/admin/projects" className="mt-4 inline-block text-sm text-brand-700 hover:underline">
            بازگشت به فهرست پروژه‌ها
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const state = projectState(project, today);
  const canUpgrade = upgradeOptions(project).length > 0;
  const announce = (text) => {
    setNotice(text);
    setDialog(null);
  };

  async function submitPlan(kind, change) {
    await changePlan(project.code, change, today);
    const verb = kind === 'upgrade' ? 'ارتقاء' : 'تمدید';
    announce(change.timing === 'reserve' ? `${verb} به‌صورت طرح رزرو ثبت و فاکتور آن صادر شد.` : `${verb} طرح از امروز اعمال و فاکتور آن صادر شد.`);
  }

  return (
    <AdminLayout title="جزئیات پروژه">
      <div className="projects-page space-y-5">
        {/* سربرگ */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <nav aria-label="مسیر" className="text-xs text-slate-600">
              <Link href="/admin/projects" className="inline-block py-1.5 hover:text-brand-700 hover:underline">
                پروژه‌ها
              </Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">
                <bdi>#{project.code}</bdi>
              </span>
            </nav>
            <h2 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold text-slate-900">
              <bdi className="break-all">{project.name}</bdi>
              <StateBadge state={state} />
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDialog({ type: 'edit' })}>
              ویرایش پروژه
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                if (project.enabled && !window.confirm('با توقف پروژه، همه‌ی کلیدهای آن هم از کار می‌افتند. ادامه می‌دهید؟')) return;
                await saveProject({ ...project, enabled: !project.enabled });
                setNotice(project.enabled ? 'پروژه متوقف شد.' : 'پروژه دوباره فعال شد.');
              }}
            >
              {project.enabled ? 'توقف پروژه' : 'فعال‌سازی پروژه'}
            </Button>
          </div>
        </div>

        <p className="text-xs leading-6 text-slate-600">
          <span className="inline-block ml-2 rounded-md bg-brand-50 px-2 py-1 font-semibold text-brand-700">نسخه نمایشی</span>
          داده‌ها آزمایشی‌اند و بعداً از بک‌اند Map.ir خوانده می‌شوند. کلیدها در Map.ir معتبر نیستند.
        </p>

        <p role="status" aria-live="polite" className={notice ? 'rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800' : 'sr-only'}>
          {notice}
        </p>

        <div className="grid gap-5 xl:grid-cols-2">
          {/* اطلاعات کاربر */}
          <Section id="owner" title="اطلاعات کاربر">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label="نام و نام خانوادگی">{project.owner}</Field>
              <Field label="سازمان">{project.org}</Field>
              <Field label="ایمیل" ltr>
                {project.email && (
                  <a href={`mailto:${project.email}`} className="inline-block py-1 text-brand-700 hover:underline">
                    {project.email}
                  </a>
                )}
              </Field>
              <Field label="شماره موبایل" ltr>
                {project.mobile && (
                  <a href={`tel:${project.mobile}`} className="inline-block py-1 text-brand-700 hover:underline">
                    {project.mobile}
                  </a>
                )}
              </Field>
              <Field label="وضعیت فاکتور">{project.invoice}</Field>
            </dl>
          </Section>

          {/* طرح‌ها */}
          <Section
            id="plans"
            title="طرح‌های فعال و رزرو"
            action={
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setDialog({ type: 'plan', kind: 'renew' })}>
                  تمدید
                </Button>
                <Button size="sm" onClick={() => setDialog({ type: 'plan', kind: 'upgrade' })} disabled={!canUpgrade}>
                  ارتقاء
                </Button>
              </div>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <PlanCard
                label="طرح فعال"
                plan={project.plan}
                expiry={project.expiry}
                today={today}
                tone={daysLeft(project, today) < 0 ? 'border-red-200 bg-red-50/40' : 'border-brand-200 bg-brand-50'}
              />
              <PlanCard
                label="طرح رزرو"
                plan={project.reserved?.plan}
                start={project.reserved?.start}
                expiry={project.reserved?.expiry}
                today={today}
                tone="border-slate-200 border-dashed"
              >
                {project.reserved && (
                  <button
                    type="button"
                    className="mt-1 py-2 text-xs text-red-700 hover:underline"
                    onClick={async () => {
                      if (!window.confirm(`طرح رزرو «${project.reserved.plan}» لغو شود؟`)) return;
                      await cancelReserve(project.code);
                      setNotice('طرح رزرو لغو شد.');
                    }}
                  >
                    لغو طرح رزرو
                  </button>
                )}
              </PlanCard>
            </div>
            {!canUpgrade && <p className="mt-3 text-xs text-slate-600">پروژه روی بالاترین پلن است.</p>}
          </Section>
        </div>

        <Section
          id="invoices"
          title={`سابقه فاکتورها (${fa(project.invoices?.length || 0)})`}
          action={
            <Button size="sm" onClick={() => setDialog({ type: 'invoice' })}>
              + صدور فاکتور
            </Button>
          }
        >
          <InvoiceHistory project={project} today={today} onNotice={setNotice} />
        </Section>

        {/* کلیدها */}
        <Section
          id="keys"
          title={`کلیدهای دسترسی (${fa(project.tokens.filter((t) => !t.revoked).length)})`}
          action={
            <Button size="sm" disabled={!usable(state)} onClick={() => setDialog({ type: 'token' })}>
              + کلید جدید
            </Button>
          }
        >
          {!usable(state) && <p className="mb-3 text-xs text-amber-800">برای ساخت کلید، پروژه باید فعال و دارای اعتبار باشد.</p>}
          {project.tokens.length ? (
            <div className="grid gap-3 lg:grid-cols-2">
              {project.tokens.map((token) => (
                <TokenCard
                  key={token.value}
                  token={token}
                  expiry={tokenExpiry(project, token)}
                  state={tokenState(project, token, today)}
                  onChange={async (next) => {
                    await saveProject({ ...project, tokens: project.tokens.map((t) => (t === token ? next : t)) });
                    setNotice(next.revoked ? `کلید «${token.name}» لغو شد.` : `کلید «${token.name}» تازه شد؛ مقدار قبلی دیگر کار نمی‌کند.`);
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">هنوز کلیدی برای این پروژه ساخته نشده است.</p>
          )}
        </Section>

        <UsageReports project={project} today={today} onNotice={setNotice} />

        <div className="flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            className="py-2 text-xs text-red-700 hover:underline"
            onClick={async () => {
              if (!window.confirm(`پروژه «${project.name}» و همه‌ی کلیدهای آن حذف شوند؟`)) return;
              await removeProject(project.code);
              router.push('/admin/projects');
            }}
          >
            حذف پروژه
          </button>
        </div>
      </div>

      {dialog?.type === 'plan' && (
        <PlanDialog kind={dialog.kind} project={project} today={today} onClose={() => setDialog(null)} onSubmit={(change) => submitPlan(dialog.kind, change)} />
      )}
      {dialog?.type === 'invoice' && (
        <div className="projects-page">
          <IssueInvoiceDialog projects={[project]} today={today} onClose={() => setDialog(null)} onDone={announce} />
        </div>
      )}
      {(dialog?.type === 'edit' || dialog?.type === 'token') && (
        <ProjectDialog
          key={dialog.type}
          project={project}
          initialView={dialog.type === 'edit' ? 'edit' : 'newToken'}
          today={today}
          onClose={() => setDialog(null)}
          onDelete={() => {}}
          onSave={async (next) => {
            await saveProject(next);
            announce(dialog.type === 'edit' ? 'تغییرات پروژه ثبت شد.' : 'کلید جدید ساخته شد.');
          }}
        />
      )}
    </AdminLayout>
  );
}
