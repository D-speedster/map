import { prisma } from '@/lib/prisma';
import { errorResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireSalesAccess } from '@/lib/sales-auth';
import { prepareDiscount } from '@/lib/discounts';
import { auditDiscount } from '@/lib/discounts-server';

/** انتقال کدهایی که پیش از این فقط در مرورگر بودند. کد تکراری یا نامعتبر رد می‌شود و در skipped برمی‌گردد. */
export async function POST(request) {
  const auth = await requireSalesAccess('write');
  if (auth.error) return auth.error;
  try {
    const items = (await request.json().catch(() => null))?.items;
    if (!Array.isArray(items) || !items.length || items.length > 1000) return errorResponse('فهرست کدها معتبر نیست.');
    const skipped = [];
    let imported = 0;
    await prisma.$transaction(async (tx) => {
      // از آخر به اول، تا ترتیب «جدیدترین اول» حفظ شود
      for (const item of [...items].reverse()) {
        const { data } = prepareDiscount(item, { legacy: true });
        const usable = data &&
          !(await tx.discountCode.count({ where: { code: data.code } })) &&
          (!data.customerId || (await tx.customer.count({ where: { id: data.customerId } })));
        if (!usable) {
          skipped.push(String(item?.code ?? '').slice(0, 32));
          continue;
        }
        const discount = await tx.discountCode.create({ data: { ...data, createdAt: new Date() } });
        await auditDiscount(tx, auth.adminUser, 'import', discount);
        imported += 1;
      }
    }, { timeout: 30000 });
    return successResponse({ imported, skipped });
  } catch (err) {
    if (err?.code === 'P2002') return errorResponse('هم‌زمان کد دیگری ثبت شد. صفحه را تازه کنید.', [], 409);
    return serverErrorResponse('خطا در انتقال کدهای مرورگر', err);
  }
}
