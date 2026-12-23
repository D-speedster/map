import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { finalizeBlockers, parseGatewayReport, reconcile } from '@/lib/tax-gateway';
import { ONLINE } from '@/lib/tax-invoices';
import { readFirstSheet } from '@/lib/xlsx-read';

const batch = { year: 1405, month: 9, vatPercent: 10 };
const head = { A: 'شماره تراکنش', C: 'مبلغ(ریال)', E: 'وضعیت تراکنش', F: 'تاریخ ایجاد', G: 'زمان ایجاد', V: 'توضیحات پرداخت', Y: 'مبلغ استرداد شده' };
const line = (invoice, over = {}) => ({
  A: '9' + invoice, C: '19800000', E: 'تایید شده', F: '1405-09-02', G: '11:35:29', V: `خرید پلن - شماره فاکتور: ${invoice} - سرور: swarm`, ...over,
});
const row = (invoice, over = {}) => ({
  id: 'r' + invoice, section: 'legal', kind: 'legal', sourceInvoiceId: String(invoice), buyerName: 'شرکت', nationalId: '10101010101', postalCode: '',
  planName: 'استارت‌آپ', unitPrice: 18000000, months: 1, discount: 0, collectedVia: ONLINE, paidAmount: 19800000, paidAt: '2026-11-23T08:08:49Z', reviewed: false, ...over,
});
const check = (lines, rows) => reconcile({ ...batch, gatewayRows: parseGatewayReport([head, ...lines]).transactions }, rows);

function zip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text));
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42);
    locals.push(h, Buffer.from(name), data); central.push(c, Buffer.from(name));
    offset += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

test('خواندن سلول‌های متنی، مشترک، عددی و خالی اکسل', () => {
  const sheet = '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>الف &amp; ب</t></is></c><c r="B1" s="1"/><c r="C1"><v>123</v></c><c r="D1" t="s"><v>1</v></c></row></sheetData>';
  const file = zip({ 'xl/worksheets/sheet1.xml': sheet, 'xl/sharedStrings.xml': '<sst><si><t>x</t></si><si><r><t>دو</t></r><r><t xml:space="preserve"> تکه</t></r></si></sst>' });
  assert.deepEqual(readFirstSheet(file), [{ A: 'الف & ب', C: '123', D: 'دو تکه' }]);
  assert.throws(() => readFirstSheet(Buffer.from('not excel')));
});

test('شماره‌ی فاکتور از توضیحات و زمان شمسی به وقت تهران', () => {
  const { transactions, errors } = parseGatewayReport([head, line(36808)]);
  assert.deepEqual(errors, []);
  assert.deepEqual(transactions[0], { ref: '936808', amount: 19800000, at: '2026-11-23T08:05:29.000Z', invoiceId: '36808', status: 'تایید شده', refunded: false });
  assert.match(parseGatewayReport([{ A: 'x' }]).errors[0], /زرین‌پال نیست/);
  assert.equal(parseGatewayReport([head, line(1, { C: '' })]).errors.length, 1);
  assert.equal(parseGatewayReport([head, line(1), line(1)]).errors.length, 1);
});

test('تطبیق کامل و ندیده‌گرفتن پرداخت ماه بعد', () => {
  const r = check([line(1), line(2, { F: '1405-10-01' }), line(3, { F: '1405-09-30', G: '23:50:00' })], [row(1), row(9, { sourceInvoiceId: null, collectedVia: 'قراردادی', paidAmount: null })]);
  assert.equal(r.ok, true);
  assert.deepEqual([r.matched.length, r.total], [1, 19800000]);
  // همان پرداخت دم مرز در ماه بعد با شماره‌ی فاکتور پیدا می‌شود
  assert.equal(check([line(3, { F: '1405-08-30', G: '23:58:00' })], [row(3)]).ok, true);
});

test('سه نوع اختلاف جدا گزارش می‌شود', () => {
  const r = check([line(1, { C: '19800010' }), line(2)], [row(1), row(3)]);
  assert.deepEqual([r.different.length, r.withoutPayment[0].id, r.withoutInvoice[0].invoiceId, r.ok], [1, 'r3', '2', false]);
  assert.equal(check([line(1, { E: 'ناموفق' })], [row(1)]).withoutPayment.length, 1);
});

test('فاکتور آنلاین دستی با مبلغ پیدا می‌شود، و هر پرداخت فقط یک بار', () => {
  const manual = (id) => row(id, { sourceInvoiceId: null, section: 'manual', paidAmount: null });
  assert.equal(check([line(5)], [manual(1)]).ok, true);
  assert.equal(check([line(5)], [manual(1), manual(2)]).withoutPayment.length, 1);
});

test('استرداد: هشدار برای فاکتور موجود، بی‌اثر وقتی فاکتور حذف شده', () => {
  const refunded = [line(1, { Y: '19800000' })];
  assert.deepEqual([check(refunded, [row(1)]).refunded.length, check(refunded, []).ok], [1, true]);
});

test('نهایی‌شدن به بررسی و گزارش زرین‌پال وابسته است', () => {
  const gatewayRows = parseGatewayReport([head, line(1)]).transactions;
  assert.equal(finalizeBlockers(batch, []).length, 1);
  assert.equal(finalizeBlockers(batch, [row(1)]).length, 1);
  assert.deepEqual(finalizeBlockers({ ...batch, gatewayRows }, [row(1)]), []);
  assert.equal(finalizeBlockers({ ...batch, gatewayRows }, [row(1), row(2, { planName: '' })]).length, 2);
  assert.deepEqual(finalizeBlockers(batch, [row(1, { sourceInvoiceId: null, collectedVia: 'قراردادی', paidAmount: null })]), []);
});
