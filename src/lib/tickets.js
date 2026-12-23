/**
 * منطق مشترک سیستم تیکتینگ (سمت سرور و کلاینت).
 */
import { normalizeDigits } from '@/lib/sales-utils';

export const TICKET_STATUSES = {
  open: { label: 'باز', hint: 'منتظر پاسخ پشتیبانی', variant: 'warning', active: true },
  in_progress: { label: 'در حال بررسی', hint: 'پشتیبانی روی آن کار می‌کند', variant: 'info', active: true },
  waiting_customer: { label: 'منتظر مشتری', hint: 'پاسخ داده شده؛ منتظر مشتری', variant: 'primary', active: true },
  resolved: { label: 'حل‌شده', hint: 'مشکل برطرف شده', variant: 'success', active: false },
  closed: { label: 'بسته', hint: 'بایگانی شده', variant: 'default', active: false },
};

export const TICKET_PRIORITIES = {
  urgent: { label: 'فوری', variant: 'danger', rank: 0, responseHours: 1 },
  high: { label: 'زیاد', variant: 'warning', rank: 1, responseHours: 4 },
  normal: { label: 'معمولی', variant: 'info', rank: 2, responseHours: 24 },
  low: { label: 'کم', variant: 'default', rank: 3, responseHours: 72 },
};

export const TICKET_CATEGORIES = {
  technical: 'فنی',
  billing: 'مالی و فاکتور',
  subscription: 'اشتراک و پلن',
  account: 'حساب کاربری',
  api: 'API و توکن',
  other: 'سایر',
};

export const TICKET_CHANNELS = {
  phone: 'تلفن',
  email: 'ایمیل',
  messenger: 'پیام‌رسان',
  panel: 'پنل کاربری',
  in_person: 'حضوری',
};

export const MESSAGE_KINDS = {
  staff: 'پاسخ پشتیبانی',
  customer: 'پیام مشتری',
  note: 'یادداشت داخلی',
  event: 'رویداد',
};

export const ACTIVE_STATUSES = Object.keys(TICKET_STATUSES).filter((s) => TICKET_STATUSES[s].active);

export const LIMITS = { subject: 150, body: 5000, requesterName: 100, requesterContact: 100 };

const pick = (map, value, fallback) => (Object.prototype.hasOwnProperty.call(map, value) ? value : fallback);
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/** ورودی ساخت تیکت را بررسی می‌کند. */
export function parseNewTicket(body) {
  const errors = [];
  const subject = text(body?.subject);
  const message = text(body?.message);
  const customerId = text(body?.customerId) || null;
  const requesterName = text(body?.requesterName) || null;
  const requesterContact = text(body?.requesterContact) || null;

  if (!subject) errors.push('موضوع تیکت را بنویسید.');
  else if (subject.length > LIMITS.subject) errors.push(`موضوع حداکثر ${LIMITS.subject} نویسه است.`);
  if (!message) errors.push('متن درخواست را بنویسید.');
  else if (message.length > LIMITS.body) errors.push(`متن حداکثر ${LIMITS.body} نویسه است.`);
  if (!customerId && !requesterName) errors.push('مشتری را از CRM انتخاب کنید یا نام درخواست‌دهنده را بنویسید.');
  if (requesterName && requesterName.length > LIMITS.requesterName) errors.push('نام درخواست‌دهنده طولانی است.');
  if (requesterContact && requesterContact.length > LIMITS.requesterContact) errors.push('راه ارتباطی طولانی است.');

  return {
    errors,
    data: {
      subject,
      message,
      customerId,
      requesterName: customerId ? null : requesterName,
      requesterContact,
      category: pick(TICKET_CATEGORIES, body?.category, 'technical'),
      priority: pick(TICKET_PRIORITIES, body?.priority, 'normal'),
      channel: pick(TICKET_CHANNELS, body?.channel, 'phone'),
      assigneeId: text(body?.assigneeId) || null,
    },
  };
}

/** تغییرات مجاز روی تیکت. فقط فیلدهای موجود در body برگردانده می‌شوند. */
export function parseTicketPatch(body) {
  const errors = [];
  const data = {};
  const has = (k) => body && Object.prototype.hasOwnProperty.call(body, k);
  const enumField = (key, map, label) => {
    if (!has(key)) return;
    if (!Object.prototype.hasOwnProperty.call(map, body[key])) errors.push(`${label} معتبر نیست.`);
    else data[key] = body[key];
  };
  enumField('status', TICKET_STATUSES, 'وضعیت');
  enumField('priority', TICKET_PRIORITIES, 'اولویت');
  enumField('category', TICKET_CATEGORIES, 'دسته‌بندی');
  enumField('channel', TICKET_CHANNELS, 'کانال');
  if (has('assigneeId')) data.assigneeId = text(body.assigneeId) || null;
  if (has('customerId')) data.customerId = text(body.customerId) || null;
  if (has('subject')) {
    const subject = text(body.subject);
    if (!subject || subject.length > LIMITS.subject) errors.push('موضوع معتبر نیست.');
    else data.subject = subject;
  }
  return { errors, data };
}

/** ورودی پیام جدید. status اختیاری است و وضعیت بعد از ثبت را تعیین می‌کند. */
export function parseNewMessage(body) {
  const errors = [];
  const kind = ['staff', 'customer', 'note'].includes(body?.kind) ? body.kind : null;
  const message = text(body?.body);
  if (!kind) errors.push('نوع پیام معتبر نیست.');
  if (!message) errors.push('متن پیام را بنویسید.');
  else if (message.length > LIMITS.body) errors.push(`متن حداکثر ${LIMITS.body} نویسه است.`);
  let status = null;
  if (body?.status != null && body.status !== '') {
    if (!Object.prototype.hasOwnProperty.call(TICKET_STATUSES, body.status)) errors.push('وضعیت معتبر نیست.');
    else status = body.status;
  }
  return { errors, data: { kind, body: message, status } };
}

/**
 * وضعیت پیش‌فرض بعد از ثبت پیام:
 * - پاسخ پشتیبانی → منتظر مشتری
 * - پیام مشتری → باز (اگر حل‌شده/بسته بود، دوباره باز می‌شود)
 * - یادداشت داخلی → بدون تغییر
 */
export function statusAfterMessage(current, kind, requested = null) {
  if (requested) return requested;
  if (kind === 'staff') return 'waiting_customer';
  if (kind === 'customer') return 'open';
  return current;
}

/** مهلت اولین پاسخ بر اساس اولویت. */
export function responseDueAt(ticket) {
  const hours = TICKET_PRIORITIES[ticket.priority]?.responseHours ?? 24;
  return new Date(new Date(ticket.createdAt).getTime() + hours * 3600 * 1000);
}

/**
 * وضعیت مهلت پاسخ (SLA):
 * met: به‌موقع پاسخ داده شد | breached: دیر | overdue: گذشته و هنوز پاسخی نیست | due: در مهلت | none: غیرفعال
 */
export function slaState(ticket, now = new Date()) {
  const due = responseDueAt(ticket);
  if (ticket.firstResponseAt) return new Date(ticket.firstResponseAt) <= due ? 'met' : 'breached';
  if (!TICKET_STATUSES[ticket.status]?.active) return 'none';
  return now > due ? 'overdue' : 'due';
}

/** شرط Prisma برای جست‌وجو در شماره، موضوع، نام مشتری/درخواست‌دهنده و کد پروژه. */
export function ticketSearchWhere(query) {
  const raw = normalizeDigits(String(query || '').trim()).replace(/^#/, '');
  if (!raw) return {};
  const or = [
    { subject: { contains: raw, mode: 'insensitive' } },
    { requesterName: { contains: raw, mode: 'insensitive' } },
    { requesterContact: { contains: raw, mode: 'insensitive' } },
    { customer: { name: { contains: raw, mode: 'insensitive' } } },
  ];
  if (/^\d{1,9}$/.test(raw)) {
    or.push({ number: Number(raw) }, { customer: { projectCode: Number(raw) } });
  }
  return { OR: or };
}

/** متن رویداد برای تغییر فیلدها (در گفت‌وگو نمایش داده می‌شود). */
export function describeChanges(before, after, names = {}) {
  const lines = [];
  if (after.status && after.status !== before.status) {
    lines.push(`وضعیت: ${TICKET_STATUSES[before.status]?.label} ← ${TICKET_STATUSES[after.status]?.label}`);
  }
  if (after.priority && after.priority !== before.priority) {
    lines.push(`اولویت: ${TICKET_PRIORITIES[before.priority]?.label} ← ${TICKET_PRIORITIES[after.priority]?.label}`);
  }
  if (after.category && after.category !== before.category) {
    lines.push(`دسته‌بندی: ${TICKET_CATEGORIES[before.category]} ← ${TICKET_CATEGORIES[after.category]}`);
  }
  if (after.channel && after.channel !== before.channel) {
    lines.push(`کانال: ${TICKET_CHANNELS[before.channel]} ← ${TICKET_CHANNELS[after.channel]}`);
  }
  if ('assigneeId' in after && after.assigneeId !== before.assigneeId) {
    lines.push(after.assigneeId ? `مسئول: ${names.assignee || '—'}` : 'مسئول برداشته شد');
  }
  if ('customerId' in after && after.customerId !== before.customerId) {
    lines.push(after.customerId ? `مشتری: ${names.customer || '—'}` : 'اتصال به مشتری برداشته شد');
  }
  if (after.subject && after.subject !== before.subject) lines.push(`موضوع: ${after.subject}`);
  return lines;
}

/** زمان نسبی کوتاه فارسی (مثلاً «۵ دقیقه پیش»). */
export function timeAgo(value, now = new Date()) {
  if (!value) return '';
  const diff = Math.max(0, now.getTime() - new Date(value).getTime());
  const min = Math.floor(diff / 60000);
  const fa = (n) => new Intl.NumberFormat('fa-IR').format(n);
  if (min < 1) return 'همین حالا';
  if (min < 60) return `${fa(min)} دقیقه پیش`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${fa(h)} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${fa(d)} روز پیش`;
  return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium' }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
