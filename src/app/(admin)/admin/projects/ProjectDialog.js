import { useEffect, useRef, useState } from 'react';
import { MAP_SERVICES } from '@/data/mapServices';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { formatJalaliDate, normalizeDigits } from '@/lib/sales-utils';
import { dayOffset, invoices, plans, projectState, states, tokenExpiry, tokenState, usable } from './model';

const input = 'mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:outline-none';
const services = MAP_SERVICES.filter(s => s.isImplemented);
const demoValue = () => 'DEMO_' + crypto.randomUUID().replaceAll('-', '');

export function StateBadge({ state }) {
  const [label, variant] = states[state];
  return <Badge variant={variant}>{label}</Badge>;
}

function ProjectForm({ project, today, onSave, onCancel }) {
  const [expiry, setExpiry] = useState(project?.expiry || dayOffset(today, 30));
  const [error, setError] = useState('');
  function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    data.mobile = normalizeDigits(data.mobile.trim());
    data.name = data.name.trim();
    data.owner = data.owner.trim();
    if (!data.name || !data.owner) return setError('نام پروژه و نام کاربر را وارد کنید.');
    if (!/^09\d{9}$/.test(data.mobile)) return setError('شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.');
    if (!expiry || (expiry < today && expiry !== project?.expiry)) return setError('تاریخ اعتبار را از امروز به بعد انتخاب کنید.');
    onSave({ ...project, ...data, expiry });
  }

  return <form onSubmit={save} className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2 text-sm">
      {[
        ['name', 'نام پروژه', 'مثلاً سامانه ارسال'],
        ['owner', 'نام کاربر', 'نام و نام خانوادگی'],
        ['email', 'ایمیل کاربر', 'name@example.com'],
        ['mobile', 'شماره موبایل', '09xxxxxxxxx'],
      ].map(([key, label, placeholder]) => (
        <label key={key}>{label}
          <input required name={key} type={key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'text'}
            dir={['mobile', 'email'].includes(key) ? 'ltr' : 'auto'} defaultValue={project?.[key]}
            maxLength={key === 'email' ? 120 : 60} placeholder={placeholder} className={input} />
        </label>
      ))}
      <label>نوع پلن
        <select className={input} name="plan" defaultValue={project?.plan}>
          {Object.keys(plans).map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label>وضعیت فاکتور
        <select className={input} name="invoice" defaultValue={project?.invoice || invoices[1]}>
          {invoices.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <div className="sm:col-span-2">
        <JalaliDateInput label="تاریخ اعتبار پروژه" name="expiry" value={expiry} onChange={e => setExpiry(e.target.value)} />
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex gap-2">
      <Button type="submit">{project ? 'ذخیره تغییرات' : 'ایجاد پروژه'}</Button>
      <Button variant="secondary" onClick={onCancel}>انصراف</Button>
    </div>
  </form>;
}

function TokenForm({ project, today, onSave, onCancel }) {
  const [expiry, setExpiry] = useState(project.expiry);
  const [error, setError] = useState('');
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = data.get('name').trim();
    const selected = data.getAll('services');
    if (!name) return setError('نام توکن را وارد کنید.');
    if (project.tokens.some(t => !t.revoked && t.name.toLowerCase() === name.toLowerCase())) {
      return setError('این نام قبلاً در پروژه ثبت شده است.');
    }
    if (!selected.length) return setError('دست‌کم یک سرویس را انتخاب کنید.');
    if (!expiry || expiry < today || expiry > project.expiry) return setError('تاریخ باید از امروز تا پایان اعتبار پروژه باشد.');
    onSave({ name, services: selected, expiry, revoked: false, value: demoValue() });
  }

  return <form className="space-y-4 text-sm" onSubmit={submit}>
    <label className="block">نام توکن
      <input className={input} required name="name" maxLength={40} placeholder="مثلاً وب‌سایت یا اپلیکیشن" />
    </label>
    <JalaliDateInput name="expiry" label="تاریخ انقضای توکن" value={expiry} onChange={e => setExpiry(e.target.value)} />
    <fieldset>
      <legend className="mb-2">سرویس‌های مجاز</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl max-h-52 overflow-auto">
        {services.map(service => <label key={service.id} className="flex gap-2 items-center text-xs">
          <input className="accent-brand-600" type="checkbox" name="services" value={service.faName} />
          {service.faName}
        </label>)}
      </div>
    </fieldset>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    <div className="flex gap-2">
      <Button type="submit">ساخت توکن آزمایشی</Button>
      <Button variant="secondary" onClick={onCancel}>انصراف</Button>
    </div>
  </form>;
}

export function TokenCard({ token, expiry, state, onChange }) {
  const [shown, setShown] = useState(false);
  const [notice, setNotice] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(token.value);
      setNotice('توکن آزمایشی کپی شد.');
    } catch {
      setShown(true);
      setNotice('کپی خودکار انجام نشد. مقدار را دستی کپی کنید.');
    }
  }
  return <article className="rounded-xl border border-slate-200 p-4 space-y-3">
    <div className="flex items-center justify-between gap-2">
      <strong className="text-sm break-all">{token.name}</strong>
      <StateBadge state={state} />
    </div>
    <p className="text-xs leading-6 text-slate-500">انقضا {formatJalaliDate(expiry)} · {token.services.join('، ')}</p>
    {!token.revoked && <>
      <div className="bg-slate-50 rounded-lg flex flex-wrap items-center gap-2 p-2 text-xs">
        <code dir="ltr" className="flex-1 break-all select-all text-left">{shown ? token.value : 'DEMO_••••••' + token.value.slice(-5)}</code>
        <button className="px-1 py-1.5 text-brand-700" onClick={() => setShown(!shown)}>{shown ? 'مخفی کردن' : 'نمایش'}</button>
        <button className="px-1 py-1.5 text-brand-700" onClick={copy}>کپی</button>
      </div>
      {notice && <p role="status" className="text-xs text-slate-600">{notice}</p>}
      <div className="flex gap-4 text-xs">
        {usable(state) && <button className="py-1.5 text-brand-700" onClick={() => {
          if (window.confirm('مقدار قبلی توکن با یک مقدار آزمایشی جدید جایگزین شود؟')) onChange({ ...token, value: demoValue() });
        }}>تولید مجدد</button>}
        <button className="py-1.5 text-red-600" onClick={() => {
          if (window.confirm('توکن «' + token.name + '» لغو شود؟ این کار در این نشست قابل بازگشت نیست.')) onChange({ ...token, revoked: true });
        }}>لغو توکن</button>
      </div>
    </>}
  </article>;
}

export default function ProjectDialog({ project, initialView, today, onSave, onClose, onDelete }) {
  const ref = useRef(null);
  const [view, setView] = useState(initialView);
  const title = { edit: project ? 'ویرایش پروژه' : 'پروژه جدید', details: 'جزئیات پروژه', newToken: 'توکن جدید' };
  const state = project && projectState(project, today);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => { ref.current.scrollTop = 0; }, [view]);
  const details = () => setView('details');

  return <dialog ref={ref} dir="rtl" aria-labelledby="project-title" onCancel={onClose}
    className="m-auto w-[calc(100%_-_1.5rem)] max-w-xl rounded-2xl p-5 sm:p-6 text-slate-800 shadow-xl backdrop:bg-slate-950/40">
    <div className="flex justify-between items-center mb-3">
      <h2 id="project-title" className="font-semibold">{title[view]}</h2>
      <button onClick={onClose} aria-label="بستن" className="rounded-lg hover:bg-slate-100 px-2 text-xl">×</button>
    </div>
    <p className="text-xs text-slate-500 mb-5">نسخهٔ نمایشی · اطلاعات واقعی وارد نکنید. توکن‌ها در Map.ir معتبر نیستند.</p>
    {view === 'edit' ? <ProjectForm project={project} today={today} onSave={onSave} onCancel={project ? details : onClose} /> :
      <>
        <div className="bg-slate-50 rounded-xl p-4 mb-5 text-sm space-y-2">
          <div className="flex justify-between gap-3 items-center">
            <strong className="break-all">{project.name} · <bdi>#{project.code}</bdi></strong>
            <StateBadge state={state} />
          </div>
          <p className="text-xs break-all">{project.owner} · <bdi>{project.email}</bdi> · <bdi>{project.mobile}</bdi></p>
          <p className="text-xs leading-6">پلن {project.plan} تا {formatJalaliDate(project.expiry)} · فاکتور {project.invoice}</p>
        </div>
        {view === 'newToken' ? <TokenForm project={project} today={today} onCancel={details}
          onSave={token => {
            onSave({ ...project, tokens: [token, ...project.tokens] }, true);
            details();
          }} /> : <>
          <div className="flex flex-wrap gap-2 mb-6">
            <Button size="sm" variant="secondary" onClick={() => setView('edit')}>ویرایش پروژه</Button>
            <Button size="sm" variant="secondary" onClick={() => {
              if (!project.enabled || window.confirm('با توقف پروژه، همه توکن‌های آن هم متوقف می‌شوند. ادامه می‌دهید؟')) {
                onSave({ ...project, enabled: !project.enabled }, true);
              }
            }}>{project.enabled ? 'توقف پروژه' : 'فعال‌سازی پروژه'}</Button>
            <button className="mr-auto text-xs text-red-600" onClick={() => {
              if (window.confirm('پروژه «' + project.name + '» و همه توکن‌های آزمایشی آن حذف شوند؟')) onDelete();
            }}>حذف پروژه</button>
          </div>
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold">توکن‌های پروژه</h3>
            <Button size="sm" disabled={!usable(state)} onClick={() => setView('newToken')}>+ توکن جدید</Button>
          </div>
          {!usable(state) && <p className="text-xs text-amber-700 mb-3">برای ایجاد توکن، پروژه باید فعال و دارای اعتبار باشد.</p>}
          <div className="space-y-3">
            {!project.tokens.length && <p className="text-center p-5 text-sm text-slate-500">هنوز توکنی برای این پروژه نساخته‌اید.</p>}
            {project.tokens.map(token => <TokenCard key={token.value} token={token} expiry={tokenExpiry(project, token)} state={tokenState(project, token, today)}
              onChange={next => onSave({ ...project, tokens: project.tokens.map(t => t === token ? next : t) }, true)} />)}
          </div>
        </>}
      </>}
  </dialog>;
}
