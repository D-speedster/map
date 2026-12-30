import { useEffect, useRef, useState } from 'react';
import { MAP_SERVICES } from '@/data/mapServices';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import JalaliDateInput from '@/components/sales/JalaliDateInput';
import { formatJalaliDate } from '@/lib/sales-utils';
import { states, usable } from './model';

const input = 'mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:ring-2 focus:outline-none';
const services = MAP_SERVICES.filter(s => s.isImplemented);
const demoValue = () => 'DEMO_' + crypto.randomUUID().replaceAll('-', '');

export function StateBadge({ state }) {
  const [label, variant] = states[state];
  return <Badge variant={variant}>{label}</Badge>;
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

export default function ProjectDialog({ project, today, onSave, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} dir="rtl" aria-labelledby="project-title" onCancel={onClose}
    className="m-auto w-[calc(100%_-_1.5rem)] max-w-xl rounded-2xl p-5 sm:p-6 text-slate-800 shadow-xl backdrop:bg-slate-950/40">
    <div className="flex justify-between items-center mb-3">
      <h2 id="project-title" className="font-semibold">توکن آزمایشی جدید</h2>
      <button onClick={onClose} aria-label="بستن" className="rounded-lg hover:bg-slate-100 px-2 text-xl">×</button>
    </div>
    <p className="text-xs text-slate-500 mb-5">نسخهٔ نمایشی · اطلاعات واقعی وارد نکنید. توکن‌ها در Map.ir معتبر نیستند.</p>
    <p className="text-sm mb-4">{project.name} · <bdi>#{project.code}</bdi></p>
    <TokenForm project={project} today={today} onCancel={onClose} onSave={onSave} />
  </dialog>;
}
