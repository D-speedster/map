import { prisma } from '@/lib/prisma';
import { errorResponse, serverErrorResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { finalizeBlockers, parseGatewayReport } from '@/lib/tax-gateway';
import { batchTotals, monthLabel, sortRows } from '@/lib/tax-invoices';
import { readFirstSheet } from '@/lib/xlsx-read';

const SERIAL_LOCK = 740511; // همه‌ی عملیات سریال پشت یک قفل دیتابیس صف می‌شوند
const MAX_SERIAL = 2000000000;

/** خطایی که پیامش برای کاربر است. */
export class TaxError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** احراز دسترسی و تبدیل خطاها به پاسخ؛ مشترک همه‌ی routeها */
export async function handleTax(mode, failMessage, action) {
  const auth = await requireAccess('tax', mode);
  if (auth.error) return auth.error;
  try {
    return await action(auth.adminUser);
  } catch (err) {
    if (err instanceof TaxError) return errorResponse(err.message, [], err.status);
    if (err instanceof SyntaxError) return errorResponse('درخواست معتبر نیست.');
    if (err?.code === 'P2002') return errorResponse('این مورد هم‌زمان در جای دیگری ثبت شده است. صفحه را تازه کنید.', [], 409);
    return serverErrorResponse(failMessage, err);
  }
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** فایل اکسل زرین‌پال → تراکنش‌ها */
export async function readGatewayFile(file) {
  if (!file || typeof file !== 'object') throw new TaxError('فایل زرین‌پال را انتخاب کنید.');
  if (file.size > MAX_FILE_BYTES) throw new TaxError('حجم فایل زرین‌پال بیشتر از ۵ مگابایت است.');
  let sheet;
  try {
    sheet = readFirstSheet(Buffer.from(await file.arrayBuffer()));
  } catch {
    throw new TaxError('فایل زرین‌پال خوانده نشد. همان فایل xlsx دانلودشده را بدون تغییر بدهید.');
  }
  const { transactions, errors } = parseGatewayReport(sheet);
  if (errors.length) throw new TaxError(errors.join(' '));
  return transactions;
}

const number = (value) => (value == null ? null : Number(value));

export function serializeRow({ batchId, createdAt, updatedAt, ...row }) {
  return { ...row, unitPrice: number(row.unitPrice), discount: number(row.discount), paidAmount: number(row.paidAmount) };
}

const serializeBatch = ({ invoices, finalizedBy, ...batch }) => ({
  ...batch, finalizedBy: finalizedBy?.fullName || null,
});

const batchInclude = { invoices: true, finalizedBy: { select: { fullName: true } } };

export async function getBatch(id, db = prisma) {
  const found = await db.taxInvoiceBatch.findUnique({ where: { id }, include: batchInclude });
  if (!found) throw new TaxError('این ماه پیدا نشد.', 404);
  return { batch: serializeBatch(found), rows: sortRows(found.invoices.map(serializeRow)) };
}

/** ماه انتخاب‌شده با ردیف‌ها و آنچه صفحه برای نهایی‌کردن لازم دارد */
export async function batchView(id, db = prisma) {
  const { batch, rows } = await getBatch(id, db);
  const last = await lastSerial(db);
  const latest = await latestFinal(db);
  return { batch: { ...batch, canReopen: latest?.id === id }, rows, lastSerial: last };
}

export async function listBatches() {
  const batches = await prisma.taxInvoiceBatch.findMany({
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
    include: batchInclude,
  });
  return batches.map((found) => {
    const { id, year, month, status, vatPercent } = found;
    return { id, year, month, status, totals: batchTotals(found.invoices.map(serializeRow), vatPercent) };
  });
}

async function lastSerial(db) {
  return (await db.taxInvoice.aggregate({ _max: { serial: true } }))._max.serial;
}

function latestFinal(db) {
  return db.taxInvoiceBatch.findFirst({ where: { status: 'final' }, orderBy: [{ year: 'desc' }, { month: 'desc' }] });
}

export function audit(tx, user, action, entityId, metadata) {
  return tx.auditLog.create({
    data: { action, entityType: 'TaxInvoiceBatch', entityId, adminUserId: user.id, metadata },
  });
}

/** تغییر روی ماه پیش‌نویس. ردیف ماه قفل می‌شود تا وسط ویرایش نهایی نشود. */
export function editDraft(id, action) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "TaxInvoiceBatch" WHERE "id" = ${id} FOR UPDATE`;
    const current = await getBatch(id, tx);
    if (current.batch.status !== 'draft') throw new TaxError('این ماه نهایی شده و قابل تغییر نیست.', 409);
    return action(tx, current);
  }, { timeout: 20000 });
}

/** ثبت ردیف‌های CSV؛ اگر ماه از قبل پیش‌نویس باشد ردیف‌های آنلاینش جایگزین می‌شود و ردیف‌های دستی می‌ماند. */
export async function saveUpload({ year, month, rows, gatewayRows, replace, user }) {
  const existing = await prisma.taxInvoiceBatch.findUnique({ where: { year_month: { year, month } } });
  if (existing && existing.status === 'draft' && !replace) {
    throw new TaxError(`${monthLabel(existing)} از قبل پیش‌نویس دارد. برای جایگزینی، گزینه‌اش را تأیید کنید.`, 409);
  }
  const write = async (tx, batchId) => {
    await tx.taxInvoice.deleteMany({ where: { batchId, sourceInvoiceId: { not: null } } });
    const taken = await tx.taxInvoice.findMany({
      where: { sourceInvoiceId: { in: rows.map((row) => row.sourceInvoiceId) } },
      select: { sourceInvoiceId: true, batch: { select: { year: true, month: true } } },
    });
    if (taken.length) {
      const sample = taken.slice(0, 3).map((t) => `${t.sourceInvoiceId} (${monthLabel(t.batch)})`).join('، ');
      throw new TaxError(`${taken.length.toLocaleString('fa-IR')} فاکتور قبلاً در ماه دیگری ثبت شده است: ${sample}`, 409);
    }
    await tx.taxInvoice.createMany({ data: rows.map((row, position) => ({ ...row, position, batchId })) });
    if (gatewayRows) await tx.taxInvoiceBatch.update({ where: { id: batchId }, data: { gatewayRows } });
    await audit(tx, user, existing ? 'tax_batch_replaced' : 'tax_batch_created', batchId, { year, month, count: rows.length });
    return batchId;
  };
  if (existing) return editDraft(existing.id, (tx) => write(tx, existing.id));
  return prisma.$transaction(async (tx) => {
    const batch = await tx.taxInvoiceBatch.create({ data: { year, month } });
    return write(tx, batch.id);
  }, { timeout: 20000 });
}

const isBefore = (a, b) => a.year < b.year || (a.year === b.year && a.month < b.month);

export function finalizeBatch(id, firstSerial, user) {
  return editDraft(id, async (tx, { batch, rows }) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SERIAL_LOCK})`;
    const blockers = finalizeBlockers(batch, rows);
    const latest = await latestFinal(tx);
    if (latest && isBefore(batch, latest)) blockers.push(`${monthLabel(latest)} زودتر نهایی شده است. اول آن را باز کنید.`);
    const older = await tx.taxInvoiceBatch.findMany({ where: { status: 'draft', id: { not: id } } });
    for (const other of older) if (isBefore(other, batch)) blockers.push(`${monthLabel(other)} هنوز پیش‌نویس است.`);
    if (blockers.length) throw new TaxError(blockers.join(' '), 409);

    const last = await lastSerial(tx);
    const start = last == null ? firstSerial : last + 1;
    if (!Number.isInteger(start) || start < 1 || start + rows.length > MAX_SERIAL) throw new TaxError('شماره‌ی اولین سریال را وارد کنید.');
    for (const [index, row] of rows.entries()) {
      await tx.taxInvoice.update({ where: { id: row.id }, data: { serial: start + index } });
    }
    await tx.taxInvoiceBatch.update({
      where: { id }, data: { status: 'final', finalizedAt: new Date(), finalizedById: user.id },
    });
    await audit(tx, user, 'tax_batch_finalized', id, { from: start, to: start + rows.length - 1 });
  });
}

/** فقط آخرین ماه نهایی باز می‌شود، وگرنه سریال ماه‌های بعد جابه‌جا می‌شود. */
export function reopenBatch(id, user) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SERIAL_LOCK})`;
    const latest = await latestFinal(tx);
    if (latest?.id !== id) throw new TaxError('فقط آخرین ماه نهایی‌شده را می‌شود باز کرد.', 409);
    const range = await tx.taxInvoice.aggregate({ where: { batchId: id }, _min: { serial: true }, _max: { serial: true } });
    await tx.taxInvoice.updateMany({ where: { batchId: id }, data: { serial: null } });
    await tx.taxInvoiceBatch.update({ where: { id }, data: { status: 'draft', finalizedAt: null, finalizedById: null } });
    await audit(tx, user, 'tax_batch_reopened', id, { from: range._min.serial, to: range._max.serial });
  });
}
