// Server-side only. The gateway prefix is part of the configured base URL.
export class RegistrationError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export function registrationConfig(env = process.env) {
  const { APP_REGISTRATION_URL: url, APP_REGISTRATION_API_KEY: key,
    APP_REGISTRATION_TOKEN: token, APP_REGISTRATION_ADMIN_ID: admin } = env;
  if (![url, key, token, admin].every(v => v?.trim())) {
    throw new RegistrationError('تنظیمات اتصال به AppRegistration کامل نیست.', 503);
  }
  let base;
  try { base = new URL(url); } catch { /* handled below */ }
  if (!base || base.protocol !== 'https:' || base.username || base.password || base.search || base.hash ||
      ![key, token, admin].every(v => /^[!-~]+$/.test(v.trim()))) {
    throw new RegistrationError('تنظیمات اتصال به AppRegistration معتبر نیست.', 503);
  }
  return { base: base.href.replace(/\/+$/, ''), key: key.trim(), token: token.trim(), admin: admin.trim() };
}

const fields = {
  users: ['id', 'name', 'email', 'mobile', 'account_type', 'company', 'is_disabled'],
  apps: ['id', 'name', 'user_id', 'plan_id', 'to_date', 'is_disabled'],
  plans: ['id', 'name', 'request_per_day', 'cost_per_month', 'max_projects_count'],
};

function extract(resource, body) {
  if (body?.success === false || body?.error) throw new RegistrationError('درخواست در سرویس مپ پذیرفته نشد.');
  const candidates = [body, body?.data, body?.result, body?.value, body?.[resource],
    body?.data?.data, body?.data?.[resource], body?.result?.[resource], body?.data?.items, body?.items];
  const rows = candidates.find(Array.isArray);
  if (!rows || rows.some(row => !row || !['string', 'number'].includes(typeof row.id))) {
    throw new RegistrationError('ساختار پاسخ مپ با فهرست مورد انتظار هم‌خوانی ندارد.');
  }
  return rows.map(row => Object.fromEntries(fields[resource].map(key => {
    const value = row[key];
    return [key, ['string', 'number', 'boolean'].includes(typeof value) ? value : null];
  })));
}

export async function readRegistration(resource, params, env = process.env, request = fetch) {
  if (!Object.hasOwn(fields, resource)) throw new RegistrationError('مسیر نامعتبر است.', 400);
  const { base, key, token, admin } = registrationConfig(env);
  const url = new URL(base + '/' + resource);
  const headers = { 'x-api-key': key, token, Accept: 'application/json' };
  const user = params.get('user');
  const page = params.get('page') ?? '1';
  if (resource === 'users') {
    if (!/^[1-9]\d{0,5}$/.test(page)) throw new RegistrationError('شماره صفحه معتبر نیست.', 400);
    headers['Content-Type'] = 'application/json';
    url.searchParams.set('$top', '20');
    url.searchParams.set('$skip', String((Number(page) - 1) * 20));
  } else if (resource === 'apps') {
    if (!user || !/^[a-zA-Z0-9_-]{1,128}$/.test(user)) throw new RegistrationError('شناسهٔ کاربر معتبر نیست.', 400);
    headers['x-user-id'] = admin;
    headers['x-scopes'] = 'admin';
    url.searchParams.set('$filter', "user_id eq '" + user + "'");
  } else {
    const client = params.get('client');
    if (!client || !/^\d{1,20}$/.test(client)) throw new RegistrationError('کد پروژه معتبر نیست.', 400);
    url.searchParams.set('client_id', client);
  }
  try {
    const response = await request(url, {
      method: 'GET', headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new RegistrationError('سرویس مپ کد ' + response.status + ' برگرداند.');
    const body = await response.json();
    const items = extract(resource, body);
    if (resource === 'apps' && items.some(row => row.user_id != null && String(row.user_id) !== user)) {
      throw new RegistrationError('مالک پروژه‌های دریافتی با کاربر انتخابی مطابقت ندارد.');
    }
    const total = body?.meta?.total ?? body?.data?.total ?? body?.total ?? body?.['odata.count'];
    const more = resource === 'users' && items.length > 0 &&
      (typeof total === 'number' ? (Number(page) - 1) * 20 + items.length < total : items.length === 20);
    return { items, more };
  } catch (error) {
    if (error instanceof RegistrationError) throw error;
    if (error.name === 'TimeoutError') throw new RegistrationError('زمان پاسخ‌گویی مپ به پایان رسید.', 504);
    throw new RegistrationError('دریافت پاسخ معتبر از AppRegistration انجام نشد.');
  }
}
