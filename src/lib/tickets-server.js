/**
 * کمکی‌های سمت سرور تیکتینگ: کوئری‌ها و تبدیل به JSON.
 */
import { canAccess } from '@/lib/access';
import { ACTIVE_STATUSES, TICKET_PRIORITIES, slaState, responseDueAt } from '@/lib/tickets';

export const ticketListSelect = {
  id: true,
  number: true,
  subject: true,
  category: true,
  priority: true,
  status: true,
  channel: true,
  requesterName: true,
  requesterContact: true,
  firstResponseAt: true,
  resolvedAt: true,
  lastActivityAt: true,
  createdAt: true,
  customer: { select: { id: true, name: true, projectCode: true } },
  assignee: { select: { id: true, fullName: true } },
  _count: { select: { messages: { where: { kind: { not: 'event' } } } } },
  messages: {
    where: { kind: { in: ['customer', 'staff', 'note'] } },
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { kind: true, body: true, createdAt: true },
  },
};

export function serializeTicketListItem(t, now = new Date()) {
  const last = t.messages?.[0];
  return {
    id: t.id,
    number: t.number,
    subject: t.subject,
    category: t.category,
    priority: t.priority,
    status: t.status,
    channel: t.channel,
    requesterName: t.requesterName,
    requesterContact: t.requesterContact,
    customer: t.customer,
    assignee: t.assignee,
    firstResponseAt: t.firstResponseAt,
    resolvedAt: t.resolvedAt,
    lastActivityAt: t.lastActivityAt,
    createdAt: t.createdAt,
    messageCount: t._count?.messages ?? 0,
    lastMessage: last ? { kind: last.kind, preview: last.body.slice(0, 160), createdAt: last.createdAt } : null,
    sla: slaState(t, now),
    responseDueAt: responseDueAt(t),
  };
}

/** شرط Prisma برای تیکت‌های فعالی که مهلت اولین پاسخشان گذشته است. */
export function overdueWhere(now = new Date()) {
  return {
    status: { in: ACTIVE_STATUSES },
    firstResponseAt: null,
    OR: Object.entries(TICKET_PRIORITIES).map(([priority, meta]) => ({
      priority,
      createdAt: { lt: new Date(now.getTime() - meta.responseHours * 3600 * 1000) },
    })),
  };
}

/** کاربرانی که می‌توانند مسئول تیکت باشند (فعال و دارای دسترسی پشتیبانی). */
export async function loadAssignees(prisma) {
  const users = await prisma.adminUser.findMany({
    where: { isActive: true },
    select: {
      id: true,
      fullName: true,
      role: { select: { name: true, permissions: { select: { permission: { select: { name: true } } } } } },
    },
    orderBy: { fullName: 'asc' },
  });
  return users
    .filter((u) =>
      canAccess(
        { id: u.id, role: u.role.name, permissions: u.role.permissions.map((p) => p.permission.name) },
        'support',
        'write'
      )
    )
    .map((u) => ({ id: u.id, fullName: u.fullName }));
}

/** پیدا کردن تیکت از روی شماره (۱۰۰۱) یا شناسه. */
export function ticketWhereFromParam(param) {
  const value = String(param || '');
  return /^\d{1,9}$/.test(value) ? { number: Number(value) } : { id: value };
}

export async function loadTicketDetail(prisma, param, user) {
  const ticket = await prisma.ticket.findUnique({
    where: ticketWhereFromParam(param),
    include: {
      customer: { select: { id: true, name: true, projectCode: true, isArchived: true, source: true } },
      assignee: { select: { id: true, fullName: true } },
      createdBy: { select: { id: true, fullName: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { author: { select: { id: true, fullName: true } } },
      },
    },
  });
  if (!ticket) return null;

  let customerContext = null;
  if (ticket.customer) {
    const [activeSubscription, otherTickets] = await Promise.all([
      canAccess(user, 'sales', 'read')
        ? prisma.subscription.findFirst({
            where: { customerId: ticket.customer.id, status: 'active' },
            select: { startDate: true, endDate: true, plan: { select: { name: true } } },
          })
        : null,
      prisma.ticket.findMany({
        where: { customerId: ticket.customer.id, id: { not: ticket.id } },
        orderBy: { lastActivityAt: 'desc' },
        take: 5,
        select: { id: true, number: true, subject: true, status: true, lastActivityAt: true },
      }),
    ]);
    customerContext = {
      canViewSales: canAccess(user, 'sales', 'read'),
      activeSubscription: activeSubscription
        ? { planName: activeSubscription.plan?.name || null, startDate: activeSubscription.startDate, endDate: activeSubscription.endDate }
        : null,
      otherTickets,
    };
  }

  return {
    ...ticket,
    sla: slaState(ticket),
    responseDueAt: responseDueAt(ticket),
    customerContext,
  };
}
