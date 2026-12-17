import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeChanges,
  parseNewMessage,
  parseNewTicket,
  parseTicketPatch,
  responseDueAt,
  slaState,
  statusAfterMessage,
  ticketSearchWhere,
} from '../src/lib/tickets.js';

test('ساخت تیکت: مشتری یا نام درخواست‌دهنده لازم است و مقادیر نامعتبر پیش‌فرض می‌گیرند', () => {
  const bad = parseNewTicket({ subject: ' ', message: '' });
  assert.equal(bad.errors.length, 3);

  const ok = parseNewTicket({ subject: ' کندی نقشه ', message: 'متن', requesterName: 'علی', priority: 'xxx', channel: 'email' });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.data.subject, 'کندی نقشه');
  assert.equal(ok.data.priority, 'normal');
  assert.equal(ok.data.channel, 'email');

  // با انتخاب مشتری، نام درخواست‌دهنده نگه داشته نمی‌شود
  const linked = parseNewTicket({ subject: 's', message: 'm', customerId: 'c1', requesterName: 'x' });
  assert.equal(linked.data.requesterName, null);
  assert.equal(linked.data.customerId, 'c1');
});

test('ویرایش تیکت فقط مقادیر مجاز را می‌پذیرد', () => {
  assert.deepEqual(parseTicketPatch({ status: 'resolved', assigneeId: '' }), { errors: [], data: { status: 'resolved', assigneeId: null } });
  assert.equal(parseTicketPatch({ status: 'deleted' }).errors.length, 1);
  assert.equal(parseTicketPatch({ priority: 'urgent', subject: '' }).errors.length, 1);
});

test('پیام جدید و وضعیت بعد از آن', () => {
  assert.equal(parseNewMessage({ kind: 'event', body: 'x' }).errors.length, 1);
  assert.equal(parseNewMessage({ kind: 'staff', body: ' ' }).errors.length, 1);
  assert.deepEqual(parseNewMessage({ kind: 'note', body: ' ok ' }).data, { kind: 'note', body: 'ok', status: null });

  assert.equal(statusAfterMessage('open', 'staff'), 'waiting_customer');
  assert.equal(statusAfterMessage('resolved', 'customer'), 'open');
  assert.equal(statusAfterMessage('in_progress', 'note'), 'in_progress');
  assert.equal(statusAfterMessage('open', 'staff', 'resolved'), 'resolved');
});

test('مهلت پاسخ بر اساس اولویت', () => {
  const createdAt = new Date('2026-12-17T08:00:00Z');
  const urgent = { priority: 'urgent', status: 'open', createdAt, firstResponseAt: null };
  assert.equal(responseDueAt(urgent).toISOString(), '2026-12-17T09:00:00.000Z');
  assert.equal(slaState(urgent, new Date('2026-12-17T08:30:00Z')), 'due');
  assert.equal(slaState(urgent, new Date('2026-12-17T09:30:00Z')), 'overdue');
  assert.equal(slaState({ ...urgent, firstResponseAt: new Date('2026-12-17T08:40:00Z') }), 'met');
  assert.equal(slaState({ ...urgent, firstResponseAt: new Date('2026-12-17T10:00:00Z') }), 'breached');
  assert.equal(slaState({ ...urgent, status: 'closed' }, new Date('2026-12-18T00:00:00Z')), 'none');
});

test('جستجو: شماره تیکت و کد پروژه با ارقام فارسی', () => {
  assert.deepEqual(ticketSearchWhere(''), {});
  const where = ticketSearchWhere('#۱۰۰۲');
  assert.ok(where.OR.some((c) => c.number === 1002));
  assert.ok(where.OR.some((c) => c.customer?.projectCode === 1002));
  assert.ok(!ticketSearchWhere('نقشه').OR.some((c) => 'number' in c));
});

test('متن رویداد تغییرات', () => {
  const before = { status: 'open', priority: 'normal', assigneeId: null, category: 'technical' };
  assert.deepEqual(describeChanges(before, { status: 'open' }), []);
  assert.deepEqual(describeChanges(before, { status: 'resolved', assigneeId: 'u1' }, { assignee: 'سارا' }), [
    'وضعیت: باز ← حل‌شده',
    'مسئول: سارا',
  ]);
});
