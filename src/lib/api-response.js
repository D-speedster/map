import { NextResponse } from 'next/server';

export function successResponse(data = {}, message = 'عملیات با موفقیت انجام شد', status = 200) {
  return NextResponse.json(
    { success: true, message, data, errors: [] },
    { status }
  );
}

export function errorResponse(message = 'خطایی رخ داد', errors = [], status = 400) {
  return NextResponse.json(
    { success: false, message, data: {}, errors },
    { status }
  );
}

export function unauthorizedResponse() {
  return errorResponse('دسترسی غیر مجاز', [], 401);
}

export function notFoundResponse(message = 'مورد مورد نظر یافت نشد') {
  return errorResponse(message, [], 404);
}

/**
 * توضیح قابل‌فهم برای خطای سرور، بدون افشای جزئیات حساس در production.
 * - کد خطای Prisma (مثل P2002) همیشه برگردانده می‌شود.
 * - کلاینت Prisma قدیمی (مدل جدید روی prisma.* تعریف نشده) با راهنمای رفع گزارش می‌شود.
 * - متن کامل خطا فقط در حالت توسعه برگردانده می‌شود.
 */
export function describeServerError(err) {
  const details = [];
  const message = String(err?.message || err || '');
  if (err?.code && /^P\d{4}$/.test(err.code)) details.push(`کد خطای دیتابیس: ${err.code}`);
  if (err instanceof TypeError && /Cannot read properties of undefined/.test(message)) {
    details.push('کلاینت Prisma به‌روز نیست: سرور را ببندید، npm run db:deploy را بزنید و دوباره npm run dev را اجرا کنید.');
  } else if (/does not exist in the current database|relation .* does not exist/i.test(message)) {
    details.push('جدول یا ستونی در دیتابیس نیست: دستور npm run db:deploy را بزنید.');
  }
  if (process.env.NODE_ENV !== 'production' && message) details.push(message.slice(0, 500));
  return details;
}

export function serverErrorResponse(message, err) {
  console.error(err);
  return errorResponse(message, describeServerError(err), 500);
}
