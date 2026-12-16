import { normalizeDigits } from '@/lib/sales-utils';

export const plans = { 'پایه': 10000, 'حرفه‌ای': 50000, 'سازمانی': 200000 };
export const invoices = ['تأیید شده', 'در انتظار تأیید', 'رد شده'];
export const states = {
  active: ['فعال', 'success'], soon: ['نزدیک انقضا', 'warning'],
  expired: ['منقضی', 'danger'], paused: ['متوقف', 'default'], revoked: ['لغوشده', 'danger'],
};

export function dayOffset(today, days) {
  const d = new Date(today);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function projectState(project, today) {
  if (!project.enabled) return 'paused';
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
    plan, invoice: invoices[invoice], used, enabled: invoice !== 2, expiry: dayOffset(today, days),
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

export function filterTokens(projects, filters, today) {
  const query = normalizeDigits(filters.search.trim()).toLowerCase();
  const matches = filterProjects(projects, { ...filters, status: '', search: '' }, today);
  const rows = matches.flatMap(project => project.tokens.map(token => ({
    project, token, state: tokenState(project, token, today), expiry: tokenExpiry(project, token),
  }))).filter(({ project, token, state }) => matchesStatus(filters.status, state) &&
    [project.name, project.code, token.name, ...token.services]
      .some(value => normalizeDigits(String(value)).toLowerCase().includes(query)));
  if (filters.sort === 'expiry') rows.sort((a, b) => a.expiry.localeCompare(b.expiry));
  return rows;
}

export function filterProjects(projects, filters, today) {
  const query = normalizeDigits(filters.search.trim()).toLowerCase();
  return projects.filter(p => {
    const state = projectState(p, today);
    if (!matchesStatus(filters.status, state)) return false;
    if (filters.plan && p.plan !== filters.plan) return false;
    if (filters.invoice && p.invoice !== filters.invoice) return false;
    return [p.code, p.name, p.owner, p.email, p.mobile, ...p.tokens.map(t => t.name)]
      .some(value => normalizeDigits(String(value)).toLowerCase().includes(query));
  }).sort((a, b) => {
    if (filters.sort === 'expiry') return a.expiry.localeCompare(b.expiry);
    if (filters.sort === 'usage') return b.used / plans[b.plan] - a.used / plans[a.plan];
    if (filters.sort === 'name') return a.name.localeCompare(b.name, 'fa');
    return b.code - a.code;
  });
}
