import { normalizeDigits } from '@/lib/sales-utils';

export const statuses = {
  open: { label: 'در انتظار پاسخ', variant: 'warning' },
  answered: { label: 'پاسخ داده شده', variant: 'info' },
  closed: { label: 'بسته', variant: 'default' },
};

export const categories = ['فنی', 'مالی', 'اشتراک', 'حساب کاربری'];

export const examples = [
  {
    id: 1048, name: 'سارا کریمی', subject: 'نمایش نقشه در اپلیکیشن', category: 'فنی', status: 'open',
    messages: [
      { text: 'سلام، بعد از به‌روزرسانی اپلیکیشن، نقشه در بعضی دستگاه‌ها نمایش داده نمی‌شود. از کجا شروع کنیم؟', time: '۰۹:۱۰' },
      { text: 'سلام، لطفاً نسخهٔ سیستم‌عامل و پیامی را که هنگام باز شدن نقشه می‌بینید بفرستید.', time: '۰۹:۱۸', staff: true },
      { text: 'روی اندروید ۱۴ این اتفاق می‌افتد. نقشه سفید می‌ماند و خطایی نمایش داده نمی‌شود.', time: '۰۹:۴۲' },
    ],
  },
  {
    id: 1047, name: 'علی مرادی', subject: 'دریافت فاکتور تمدید', category: 'مالی', status: 'open',
    messages: [{ text: 'سلام، برای دریافت فاکتور رسمی تمدید اشتراک چه اطلاعاتی نیاز دارید؟', time: '۰۹:۳۵' }],
  },
  {
    id: 1046, name: 'مریم احمدی', subject: 'تغییر پلن اشتراک', category: 'اشتراک', status: 'answered',
    messages: [
      { text: 'امکان تغییر پلن قبل از پایان دوره وجود دارد؟', time: '۰۸:۵۰' },
      { text: 'سلام، لطفاً نام پلن موردنظر و کد پروژه را بفرستید تا شرایط تغییر را بررسی کنیم.', time: '۰۹:۲۵', staff: true },
    ],
  },
  {
    id: 1045, name: 'رضا نوری', subject: 'ویرایش مشخصات حساب', category: 'حساب کاربری', status: 'closed',
    messages: [
      { text: 'نام شرکت در پروفایل ما به‌درستی نمایش داده نمی‌شود.', time: '۰۸:۲۰' },
      { text: 'نام شرکت اصلاح شد. لطفاً صفحهٔ حساب را دوباره باز کنید.', time: '۰۸:۴۵', staff: true },
    ],
  },
];

export function filterTickets(tickets, status, query) {
  const term = normalizeDigits(query.trim()).toLowerCase();
  return tickets.filter(ticket =>
    (!status || ticket.status === status) &&
    normalizeDigits([ticket.name, ticket.subject, ticket.category, '#' + ticket.id].join(' ')).toLowerCase().includes(term)
  );
}

export function messageTime() {
  return new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit' }).format(new Date());
}
