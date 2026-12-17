import { prisma } from '@/lib/prisma';
import { errorResponse, notFoundResponse, serverErrorResponse, successResponse } from '@/lib/api-response';
import { requireAccess } from '@/lib/authorization';
import { TICKET_STATUSES, describeChanges, parseNewMessage, statusAfterMessage } from '@/lib/tickets';
import { loadTicketDetail, ticketWhereFromParam } from '@/lib/tickets-server';

export const dynamic = 'force-dynamic';

/** ثبت پاسخ پشتیبانی، پیام مشتری یا یادداشت داخلی. body: { kind, body, status? } */
export async function POST(request, { params }) {
  const auth = await requireAccess('support', 'write');
  if (auth.error) return auth.error;
  try {
    const ticket = await prisma.ticket.findUnique({ where: ticketWhereFromParam(params.ticketId) });
    if (!ticket) return notFoundResponse('تیکت پیدا نشد.');

    const { errors, data } = parseNewMessage(await request.json());
    if (errors.length) return errorResponse(errors[0], errors, 400);

    const now = new Date();
    const status = statusAfterMessage(ticket.status, data.kind, data.status);
    const update = { status, lastActivityAt: now };
    if (data.kind === 'staff' && !ticket.firstResponseAt) update.firstResponseAt = now;
    if (status !== ticket.status) {
      update.resolvedAt = TICKET_STATUSES[status].active ? null : ticket.resolvedAt || now;
    }

    // رویداد فقط برای تغییرهای مهم: انتخاب دستی وضعیت، یا باز شدن دوباره‌ی تیکت حل‌شده/بسته
    const reopened = !TICKET_STATUSES[ticket.status].active && TICKET_STATUSES[status].active;
    const logEvent = status !== ticket.status && (data.status || reopened);

    await prisma.$transaction([
      prisma.ticketMessage.create({
        data: { ticketId: ticket.id, kind: data.kind, body: data.body, authorId: auth.adminUser.id, createdAt: now },
      }),
      ...(logEvent
        ? [
            prisma.ticketMessage.create({
              data: {
                ticketId: ticket.id,
                kind: 'event',
                body: describeChanges(ticket, { status }).join('\n'),
                authorId: auth.adminUser.id,
                createdAt: new Date(now.getTime() + 1),
              },
            }),
          ]
        : []),
      prisma.ticket.update({ where: { id: ticket.id }, data: update }),
    ]);

    const messages = { staff: 'پاسخ ثبت شد.', customer: 'پیام مشتری ثبت شد.', note: 'یادداشت داخلی ثبت شد.' };
    return successResponse(
      { ticket: await loadTicketDetail(prisma, ticket.id, auth.adminUser) },
      messages[data.kind],
      201
    );
  } catch (err) {
    return serverErrorResponse('خطا در ثبت پیام', err);
  }
}
