import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { TICKET_STATUSES, describeChanges, parseTicketPatch } from '@/lib/tickets';
import { loadTicketDetail, ticketWhereFromParam } from '@/lib/tickets-server';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const auth = await requireAccess('support', 'read');
  if (auth.error) return auth.error;
  try {
    const ticket = await loadTicketDetail(prisma, params.ticketId, auth.adminUser);
    if (!ticket) return notFoundResponse('تیکت پیدا نشد.');
    return successResponse({ ticket });
  } catch (err) {
    return serverErrorResponse('خطا در دریافت تیکت', err);
  }
}

export async function PATCH(request, { params }) {
  const auth = await requireAccess('support', 'write');
  if (auth.error) return auth.error;
  try {
    const before = await prisma.ticket.findUnique({ where: ticketWhereFromParam(params.ticketId) });
    if (!before) return notFoundResponse('تیکت پیدا نشد.');

    const { errors, data } = parseTicketPatch(await request.json());
    if (errors.length) return errorResponse(errors[0], errors, 400);

    const names = {};
    if (data.assigneeId) {
      const user = await prisma.adminUser.findFirst({ where: { id: data.assigneeId, isActive: true }, select: { fullName: true } });
      if (!user) return errorResponse('مسئول انتخاب‌شده پیدا نشد.', [], 404);
      names.assignee = user.fullName;
    }
    if (data.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: data.customerId }, select: { name: true } });
      if (!customer) return errorResponse('مشتری انتخاب‌شده پیدا نشد.', [], 404);
      names.customer = customer.name;
      data.requesterName = null;
    }

    const changes = describeChanges(before, data, names);
    if (changes.length === 0) {
      return successResponse({ ticket: await loadTicketDetail(prisma, before.id, auth.adminUser) }, 'تغییری ثبت نشد.');
    }

    const now = new Date();
    const update = { ...data, lastActivityAt: now };
    if (data.status && data.status !== before.status) {
      update.resolvedAt = TICKET_STATUSES[data.status].active ? null : before.resolvedAt || now;
    }

    await prisma.$transaction([
      prisma.ticket.update({ where: { id: before.id }, data: update }),
      prisma.ticketMessage.create({
        data: { ticketId: before.id, kind: 'event', body: changes.join('\n'), authorId: auth.adminUser.id },
      }),
    ]);

    return successResponse({ ticket: await loadTicketDetail(prisma, before.id, auth.adminUser) }, 'تیکت به‌روز شد.');
  } catch (err) {
    return serverErrorResponse('خطا در به‌روزرسانی تیکت', err);
  }
}
