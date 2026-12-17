import { prisma } from '@/lib/prisma';
import { errorResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { ACTIVE_STATUSES, TICKET_PRIORITIES, TICKET_STATUSES, TICKET_CATEGORIES, parseNewTicket, ticketSearchWhere } from '@/lib/tickets';
import { overdueWhere, serializeTicketListItem, ticketListSelect } from '@/lib/tickets-server';

export const dynamic = 'force-dynamic';

/**
 * فهرست تیکت‌ها.
 * view: active (پیش‌فرض) | all | <status> | overdue
 * assignee: me | none | <id>    priority, category, customerId, q
 * sort: activity (پیش‌فرض) | waiting (قدیمی‌ترین فعالیت اول) | newest
 */
export async function GET(request) {
  const auth = await requireAccess('support', 'read');
  if (auth.error) return auth.error;

  try {
    const sp = new URL(request.url).searchParams;
    const now = new Date();
    const view = sp.get('view') || 'active';
    const page = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(5, parseInt(sp.get('pageSize') || '30', 10) || 30));

    const and = [];
    if (view === 'active') and.push({ status: { in: ACTIVE_STATUSES } });
    else if (view === 'overdue') and.push(overdueWhere(now));
    else if (TICKET_STATUSES[view]) and.push({ status: view });

    const assignee = sp.get('assignee');
    if (assignee === 'me') and.push({ assigneeId: auth.adminUser.id });
    else if (assignee === 'none') and.push({ assigneeId: null });
    else if (assignee) and.push({ assigneeId: assignee });

    const priority = sp.get('priority');
    if (priority && TICKET_PRIORITIES[priority]) and.push({ priority });
    const category = sp.get('category');
    if (category && TICKET_CATEGORIES[category]) and.push({ category });
    const customerId = sp.get('customerId');
    if (customerId) and.push({ customerId });
    const search = ticketSearchWhere(sp.get('q'));
    if (search.OR) and.push(search);

    const where = and.length ? { AND: and } : {};
    const sort = sp.get('sort');
    const orderBy =
      sort === 'waiting'
        ? [{ lastActivityAt: 'asc' }, { number: 'asc' }]
        : sort === 'newest'
          ? [{ createdAt: 'desc' }, { number: 'desc' }]
          : [{ lastActivityAt: 'desc' }, { number: 'desc' }];

    // شمارنده‌ها فقط با فیلتر مشتری محدود می‌شوند تا کارت‌های خلاصه ثابت بمانند
    const scope = customerId ? { customerId } : {};
    const [total, tickets, byStatus, mine, unassigned, overdue, urgent] = await Promise.all([
      prisma.ticket.count({ where }),
      prisma.ticket.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize, select: ticketListSelect }),
      prisma.ticket.groupBy({ by: ['status'], where: scope, _count: true }),
      prisma.ticket.count({ where: { ...scope, assigneeId: auth.adminUser.id, status: { in: ACTIVE_STATUSES } } }),
      prisma.ticket.count({ where: { ...scope, assigneeId: null, status: { in: ACTIVE_STATUSES } } }),
      prisma.ticket.count({ where: { AND: [scope, overdueWhere(now)] } }),
      prisma.ticket.count({ where: { ...scope, priority: 'urgent', status: { in: ACTIVE_STATUSES } } }),
    ]);

    const statusCounts = Object.fromEntries(Object.keys(TICKET_STATUSES).map((s) => [s, 0]));
    for (const row of byStatus) statusCounts[row.status] = row._count;
    const active = ACTIVE_STATUSES.reduce((n, s) => n + statusCounts[s], 0);

    return successResponse({
      tickets: tickets.map((t) => serializeTicketListItem(t, now)),
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      counts: { ...statusCounts, active, all: Object.values(statusCounts).reduce((a, b) => a + b, 0), mine, unassigned, overdue, urgent },
    });
  } catch (err) {
    return serverErrorResponse('خطا در دریافت تیکت‌ها', err);
  }
}

export async function POST(request) {
  const auth = await requireAccess('support', 'write');
  if (auth.error) return auth.error;

  try {
    const { errors, data } = parseNewTicket(await request.json());
    if (errors.length) return errorResponse(errors[0], errors, 400);

    if (data.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: data.customerId }, select: { id: true } });
      if (!customer) return errorResponse('مشتری انتخاب‌شده پیدا نشد.', [], 404);
    }
    if (data.assigneeId) {
      const assignee = await prisma.adminUser.findFirst({ where: { id: data.assigneeId, isActive: true }, select: { id: true } });
      if (!assignee) return errorResponse('مسئول انتخاب‌شده پیدا نشد.', [], 404);
    }

    const ticket = await prisma.$transaction(async (tx) => {
      const created = await tx.ticket.create({
        data: {
          subject: data.subject,
          category: data.category,
          priority: data.priority,
          channel: data.channel,
          customerId: data.customerId,
          requesterName: data.requesterName,
          requesterContact: data.requesterContact,
          assigneeId: data.assigneeId,
          createdById: auth.adminUser.id,
          messages: { create: { kind: 'customer', body: data.message, authorId: auth.adminUser.id } },
        },
        select: { id: true, number: true },
      });
      if (data.customerId) {
        await tx.customerActivity.create({
          data: {
            customerId: data.customerId,
            action: 'ticket_created',
            description: `تیکت #${created.number}: ${data.subject}`,
            metadata: { ticketId: created.id, number: created.number },
            performedById: auth.adminUser.id,
          },
        });
      }
      return created;
    });

    return successResponse({ ticket }, `تیکت #${ticket.number} ثبت شد.`, 201);
  } catch (err) {
    return serverErrorResponse('خطا در ثبت تیکت', err);
  }
}
