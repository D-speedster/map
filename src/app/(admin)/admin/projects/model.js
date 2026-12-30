import { normalizeDigits } from '@/lib/sales-utils';

export const plans = { 'پایه': 10000, 'حرفه‌ای': 50000, 'سازمانی': 200000 };
export const invoices = ['تأیید شده', 'در انتظار تأیید', 'رد شده'];
export const states = {
  missing: ['بدون اشتراک فعال', 'default'], future: ['شروع نشده', 'info'], unknown: ['بدون تاریخ پایان', 'default'],
  active: ['فعال', 'success'], soon: ['نزدیک انقضا', 'warning'],
  expired: ['منقضی', 'danger'], paused: ['متوقف', 'default'], revoked: ['لغوشده', 'danger'],
};

export function dayOffset(today, days) {
  const d = new Date(today);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function projectState(project, today) {
  if (project.hasSubscription === false) return 'missing';
  if (project.start > today) return 'future';
  if (!project.expiry) return 'unknown';
  if (project.enabled === false) return 'paused';
  if (project.expiry < today) return 'expired';
  return project.expiry < dayOffset(today, 7) ? 'soon' : 'active';
}

export function tokenExpiry(project, token) {
  return token.expiry < project.expiry ? token.expiry : project.expiry;
}

export function tokenState(project, token, today) {
  if (token.revoked) return 'revoked';
  return projectState({ ...project, expiry: tokenExpiry(project, token) }, today);
}

export function usable(state) {
  return state === 'active' || state === 'soon';
}

export function sampleProjects(today) {
  return [
    [814, 'پیک آبی', 'نرگس حسینی', 'blue', 'حرفه‌ای', 83, 0, 32150, 2],
    [812, 'راه‌یار', 'مهدی ملکی', 'rahyar', 'سازمانی', 4, 1, 182300, 3],
    [809, 'نقشه محله', 'الهام سلیمی', 'local', 'پایه', 26, 0, 3540, 1],
    [805, 'سفر سبز', 'رضا امینی', 'travel', 'حرفه‌ای', -6, 1, 0, 1],
    [802, 'ناوگان شرق', 'لیلا نوری', 'east', 'سازمانی', 164, 0, 78300, 2],
    [798, 'شهرنما', 'آرش کاظمی', 'city', 'پایه', 32, 2, 0, 0],
    [795, 'رهسپار', 'بهار نادری', 'trip', 'پایه', 1, 0, 8200, 1],
    [791, 'بارآور', 'سارا کریمی', 'cargo', 'حرفه‌ای', 45, 0, 12750, 1],
  ].map(([code, name, owner, alias, plan, days, invoice, used, count]) => ({
    code, name, owner, email: alias + '@example.com', mobile: '09000000' + code,
    org: ['شرکت نمونه ' + name, '', 'استارتاپ ' + name][code % 3],
    plan, invoice: invoices[invoice], used, enabled: invoice !== 2, expiry: dayOffset(today, days),
    reserved: code === 812 ? { plan: 'سازمانی', start: dayOffset(today, days + 1), expiry: dayOffset(today, days + 365) } : null,
    tokens: Array.from({ length: count }, (_, i) => ({
      name: ['وب‌سایت', 'اپلیکیشن', 'سرور'][i],
      value: 'DEMO_' + alias + '_' + code + '_' + (i + 1),
      expiry: dayOffset(today, Math.min(days, 30 + i * 10)),
      services: i === 0 ? ['کاشی نقشه', 'جست‌وجو'] : ['مسیریابی'],
      revoked: false,
    })),
  }));
}

function matchesStatus(status, state) {
  return !status || (status === 'usable' ? usable(state) : status === state);
}

export function filterTokens(project, filters, today) {
  const query = normalizeDigits(filters.search.trim()).toLowerCase();
  const rows = project.tokens.map(token => ({
    token, state: tokenState(project, token, today), expiry: tokenExpiry(project, token),
  })).filter(({ token, state }) => matchesStatus(filters.status, state) &&
    [token.name, ...token.services]
      .some(value => normalizeDigits(String(value)).toLowerCase().includes(query)));
  if (filters.sort === 'expiry') rows.sort((a, b) => a.expiry.localeCompare(b.expiry));
  return rows;
}

export function filterProjects(projects, filters, today) {
  const query = normalizeDigits(filters.search.trim()).toLowerCase();
  return projects.filter(p => {
    const state = projectState(p, today);
    if (!matchesStatus(filters.status, state)) return false;
    if (filters.accountType && filters.accountType !== (p.accountType ? '=' + p.accountType : 'unknown')) return false;
    if (filters.plan === '__missing__' ? p.plan != null : filters.plan && p.plan !== filters.plan) return false;
    if (filters.invoice && p.invoice !== filters.invoice) return false;
    return [p.code, p.name, p.owner, p.email, p.mobile, ...(p.tokens || []).map(t => t.name)].filter(value => value != null)
      .some(value => normalizeDigits(String(value)).toLowerCase().includes(query));
  }).sort((a, b) => {
    if (filters.sort === 'expiry') return (a.expiry || '9999-12-31').localeCompare(b.expiry || '9999-12-31');
    if (filters.sort === 'usage') return b.used / plans[b.plan] - a.used / plans[a.plan];
    if (filters.sort === 'name') return a.name.localeCompare(b.name, 'fa');
    return b.code - a.code;
  });
}

/* ------------------------------------------------------------------ *
 * طرح فعال و رزرو
 * ------------------------------------------------------------------ */

export const PLAN_DURATIONS = [30, 90, 180, 365];

function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** اگر طرح فعال تمام شده و طرح رزرو دارد، طرح رزرو فعال می‌شود. */
export function withReserve(project, today) {
  const r = project.reserved;
  if (!r || project.expiry >= today) return project;
  return { ...project, plan: r.plan, expiry: r.expiry, reserved: null };
}

/** روزهای باقی‌مانده تا پایان طرح فعال (منفی یعنی گذشته). */
export function daysLeft(project, today) {
  return daysBetween(today, project.expiry);
}

/** پلن‌هایی که از پلن فعلی سقف بالاتری دارند (برای ارتقاء). */
export function upgradeOptions(project) {
  return Object.keys(plans).filter(name => plans[name] > plans[project.plan]);
}

/**
 * تمدید یا ارتقاء طرح.
 * change: { plan, days, timing: 'now' | 'reserve' }
 * - reserve: بعد از پایان طرح فعال شروع می‌شود و جای طرح رزرو قبلی را می‌گیرد.
 * - now: از امروز جایگزین طرح فعال می‌شود؛ اگر طرح رزرو باشد، بعد از طرح جدید جابه‌جا می‌شود.
 */
export function applyPlanChange(project, change, today) {
  const days = Number(change.days);
  if (!plans[change.plan]) throw new Error('پلن معتبر نیست.');
  if (!PLAN_DURATIONS.includes(days)) throw new Error('مدت طرح معتبر نیست.');
  const active = project.expiry >= today;
  if (change.timing === 'reserve') {
    if (!active) throw new Error('طرح فعالی نیست؛ طرح جدید باید از امروز شروع شود.');
    const start = dayOffset(project.expiry, 1);
    return { ...project, reserved: { plan: change.plan, start, expiry: dayOffset(start, days - 1) } };
  }
  const expiry = dayOffset(today, days - 1);
  let reserved = project.reserved;
  if (reserved) {
    const length = daysBetween(reserved.start, reserved.expiry);
    const start = dayOffset(expiry, 1);
    reserved = { ...reserved, start, expiry: dayOffset(start, length) };
  }
  return { ...project, plan: change.plan, expiry, reserved, enabled: true };
}

/* ------------------------------------------------------------------ *
 * گزارش مصرف نمایشی (قطعی بر اساس کد پروژه و تاریخ؛ با API مپ جایگزین می‌شود)
 * ------------------------------------------------------------------ */

function seeded(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** تعداد درخواست یک روز. امروز همان مصرف ثبت‌شده‌ی پروژه است. */
export function dailyUsage(project, date, today) {
  if (date > today) return 0;
  if (date === today) return project.used;
  const quota = plans[project.plan];
  const level = Math.max(project.used / quota, 0.15);
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay();
  const weekend = weekday === 5 ? 0.45 : weekday === 4 ? 0.75 : 1; // جمعه و پنجشنبه
  return Math.round(quota * Math.min(level * (0.6 + seeded(project.code, date) * 0.7) * weekend, 1.05));
}

export function usageSeries(project, from, to, today) {
  const end = to > today ? today : to;
  const rows = [];
  for (let d = from; d <= end && rows.length < 400; d = dayOffset(d, 1)) {
    rows.push({ date: d, value: dailyUsage(project, d, today) });
  }
  return rows;
}

const SERVICE_NAMES = ['کاشی نقشه', 'جست‌وجو', 'آدرس‌یابی', 'مسیریابی', 'ماتریس فاصله', 'کروکی نقشه'];

/** سهم هر سرویس از درخواست‌های بازه، به ترتیب نزولی. */
export function serviceBreakdown(project, total) {
  const names = [...new Set([...project.tokens.flatMap(t => t.services), ...SERVICE_NAMES.slice(0, 3)])];
  const weights = names.map(name => 0.2 + seeded(project.code, name) * (name === 'کاشی نقشه' ? 3 : 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  const rows = names.map((name, i) => ({ name, value: Math.round(total * weights[i] / sum) }));
  return rows.sort((a, b) => b.value - a.value);
}
