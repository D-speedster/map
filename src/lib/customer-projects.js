import { normalizeDigits, toDateInputValue } from '@/lib/sales-utils';

export function dailyQuota(plan) {
  const match = normalizeDigits(plan?.description ?? '').match(/^سقف درخواست روزانه:\s*([\d,٬]+)$/mu);
  const value = Number(match?.[1].replace(/[,٬]/g, ''));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function projectPlanOptions(plans, project, mode) {
  return plans.filter(p => mode === 'renewal' ? p.id === project.planId :
    project.quota != null && p.quota > project.quota);
}

export async function customerProjects(db, code = null, customerId = null) {
  const customers = await db.customer.findMany({
    where: {
      isArchived: false,
      projectCode: code ?? { not: null },
      ...(customerId ? { id: customerId } : {}),
    },
    orderBy: [{ projectCode: 'desc' }, { id: 'asc' }],
    select: {
      id: true, name: true, projectCode: true, accountType: true, sourceUserId: true,
      description: code != null,
      subscriptions: {
        where: { status: 'active' }, take: 1,
        select: { id: true, planId: true, startDate: true, endDate: true, plan: { select: { name: true, description: true } } },
      },
    },
  });
  return customers.map(({ id, name, projectCode, subscriptions, description, accountType, sourceUserId }) => {
    const sub = subscriptions[0];
    return {
      id, name, code: projectCode, accountType, sourceUserId, hasSubscription: Boolean(sub),
      ...(code != null && {
        description, subscriptionId: sub?.id, planId: sub?.planId,
        startDate: sub?.startDate, endDate: sub?.endDate,
      }),
      plan: sub?.plan?.name ?? null,
      start: toDateInputValue(sub?.startDate) || null,
      expiry: toDateInputValue(sub?.endDate) || null,
      quota: dailyQuota(sub?.plan),
    };
  });
}
