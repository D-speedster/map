import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRow, exportRows, needsReview, ONLINE, parsePayments, parseRowInput, rowIssues, toSheet, toXlsx,
} from '@/lib/tax-invoices';
import { readFirstSheet } from '@/lib/xlsx-read';

const head = 'paid_amount,paid_at,from_date,to_date,cost,national_number,company,postalcode,national_identity,financial_code,account_type,client_id,invoice_id';
const batch = { year: 1405, month: 8, vatPercent: 10 };
const line = (over = {}) => {
  const r = {
    paid_amount: '1980000', paid_at: '2026-10-24 11:05:05', from_date: '2026-10-24', to_date: '2026-11-23', cost: '1800000.0',
    national_number: '', company: 'شرکت نمونه', postalcode: '1234567890', national_identity: '10101010101', financial_code: '',
    account_type: 'legal', client_id: '7', invoice_id: '1', ...over,
  };
  return head.split(',').map((h) => r[h]).join(',');
};
const parse = (...rows) => parsePayments([head, ...rows].join('\n'));
const one = (over) => parse(line(over)).rows[0];

test('پرداخت کامل: ریال، یک ماه، بدون تخفیف', () => {
  const row = one();
  assert.deepEqual([row.planName, row.unitPrice, row.months, row.discount], ['استارت‌آپ', 18000000, 1, 0]);
  assert.deepEqual(computeRow(row), { amount: 18000000, vat: 1800000, total: 19800000 });
  assert.deepEqual(rowIssues(row, batch), { errors: [], warnings: [] });
});

test('تخفیف همان بستانکاری پنل ادمین است (مثال‌های جلسه)', () => {
  const year = { from_date: '2026-10-24', to_date: '2027-10-24' };
  for (const [over, discount] of [
    [{ cost: '21600000.0', paid_amount: '20143200', ...year }, 32880000],
    [{ cost: '74400000.0', paid_amount: '81400000', ...year }, 4000000],
    [{ cost: '6200000.0', paid_amount: '4840000' }, 18000000],
    [{ cost: '1800000.0', paid_amount: '198000' }, 16200000],
    [{ cost: '1800000.0', paid_amount: '1762200' }, 1980000],
  ]) {
    const row = one(over);
    assert.equal(row.discount, discount);
    assert.equal(computeRow(row).total, row.paidAmount);
  }
  assert.equal(one({ cost: '21600000', paid_amount: '23760000', ...year }).months, 12);
});

test('ردیف‌های شیت ماه قبل: مبلغ، مالیات و جمع', () => {
  for (const [unitPrice, months, discount, amount, vat, total] of [
    [18000000, 12, 21600000, 194400000, 19440000, 213840000],
    [62000000, 12, 4000000, 740000000, 74000000, 814000000],
    [62000000, 12, 0, 744000000, 74400000, 818400000],
    [62000000, 1, 18000000, 44000000, 4400000, 48400000],
    [18000000, 1, 16200000, 1800000, 180000, 1980000],
    [18000000, 1, 1980000, 16020000, 1602000, 17622000],
    [18000000, 12, 32880000, 183120000, 18312000, 201432000],
  ]) assert.deepEqual(computeRow({ unitPrice, months, discount }), { amount, vat, total });
});

test('مبلغ ناشناخته و دوره‌ی ناقص حدس زده نمی‌شود', () => {
  assert.equal(one({ cost: '1900000', paid_amount: '2090000' }).planName, '');
  assert.ok(rowIssues(one({ to_date: '2026-11-08' }), batch).errors.includes('پلن مشخص نیست'));
  assert.ok(rowIssues(one({ paid_amount: '2200000' }), batch).errors.includes('پرداختی بیشتر از قیمت پلن است'));
});

test('ارقام فارسی، حقیقی با نام شرکت و تاریخ خارج از ماه', () => {
  const row = one({ account_type: 'natural', national_number: '۰۰۱۲۳۴۵۶۷۸', postalcode: '۱۲۳۴۵۶۷۸۹۰' });
  assert.deepEqual([row.nationalId, row.postalCode], ['0012345678', '1234567890']);
  assert.equal(rowIssues(row, batch).warnings.length, 1);
  assert.equal(needsReview(row, batch), true);
  assert.equal(needsReview({ ...row, reviewed: true }, batch), false);
  assert.equal(rowIssues(one({ paid_at: '2026-10-22 23:59:00' }), batch).warnings.length, 1);
  assert.equal(rowIssues(one({ paid_at: '2026-10-23 00:00:00' }), batch).warnings.length, 0);
});

test('فایل ناقص یا تکراری پذیرفته نمی‌شود', () => {
  assert.match(parsePayments('a,b\n1,2').errors[0], /paid_amount/);
  assert.match(parse(line(), line()).errors[0], /تکراری/);
  assert.equal(parse(line({ paid_amount: 'x' })).rows.length, 0);
  assert.equal(parse(line({ account_type: 'other' })).errors.length, 1);
});

test('خروجی: ترتیب شیت، صفر اول کد ملی و فرمول ناخواسته', () => {
  const natural = { ...one({ account_type: 'natural', national_number: '0012345678', company: '' }), position: 1, serial: 982 };
  const legal = { ...one({ company: '=HYPERLINK(1)' }), position: 2, serial: 981 };
  const manual = { ...one(), section: 'manual', position: 9, serial: 980, buyerName: 'الف، ب', collectedVia: 'قراردادی' };
  const rows = [natural, legal, manual];
  // فاکتور دستی از قبل در شیت است و در خروجی نمی‌آید
  assert.deepEqual(exportRows(rows, 10, 8).map((r) => [r[0], r[9]]), [[8, 981], [9, 982]]);
  const pasted = toSheet(rows, 10, 8).split('\n').map((text) => text.split('\t'));
  assert.equal(pasted.length, 2);
  assert.deepEqual([pasted[0][0], pasted[0][1], pasted[1][2]], ['8', "'=HYPERLINK(1)", '="0012345678"']);

  const file = Buffer.from(toXlsx(rows, batch, 8));
  const sheet = readFirstSheet(file);
  assert.equal(sheet.length, 2);
  assert.deepEqual(Object.values(sheet[0]), [
    '8', '=HYPERLINK(1)', '10101010101', '7', 'استارت‌آپ', '18000000', '1', '0', ONLINE, '981', '18000000', '1800000', '19800000',
  ]);
  assert.deepEqual([sheet[1].B, sheet[1].C], ['1234567890', '0012345678']);
  assert.ok(file.includes('rightToLeft="1"'));
});

test('فرم فاکتور دستی', () => {
  const good = { kind: 'legal', buyerName: 'شرکت', nationalId: '۱۰۱۰۱۰۱۰۱۰۱', planName: 'قرارداد', unitPrice: '۵۰,۰۰۰,۰۰۰', months: '3', discount: '' };
  assert.deepEqual(parseRowInput(good).errors, []);
  assert.equal(parseRowInput(good).data.unitPrice, 50000000);
  assert.equal(parseRowInput({ ...good, discount: '150000000' }).errors.length, 1);
  assert.ok(parseRowInput({}).errors.length >= 4);
});
