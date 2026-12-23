import { getTehranGregorianDateString } from '@/lib/jalali';
import { parseSourceDate } from '@/lib/dates';

// Anchor all periods to Tehran calendar days, including the last day.
export function reportPeriod(days, now = new Date()) {
  const today = getTehranGregorianDateString(now);
  const day = (offset) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + offset);
    return parseSourceDate(date.toISOString().slice(0, 10));
  };
  return { start: day(1 - days), today: day(0), tomorrow: day(1), nextWeek: day(7), now };
}

export function buildBars(days, period, customers, subscriptions) {
  const count = days === 1 ? 12 : days;
  const step = (period.tomorrow - period.start) / count;
  const formatter = new Intl.DateTimeFormat('fa-IR', {
    timeZone: 'Asia/Tehran', ...(days === 1 ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { month: 'short', day: 'numeric' }),
  });
  const bars = Array.from({ length: count }, (_, i) => ({
    label: formatter.format(new Date(+period.start + i * step)), customers: 0, subscriptions: 0,
  }));
  for (const [field, list] of Object.entries({ customers, subscriptions })) {
    for (const { createdAt } of list) {
      const index = Math.floor((createdAt - period.start) / step);
      if (bars[index]) bars[index][field]++;
    }
  }
  return bars;
}

/** خط‌های محور از صفر تا بالای بیشترین مقدار؛ همیشه عدد صحیح، چون تعداد را نشان می‌دهند. */
export function axisTicks(peak) {
  let step = 1;
  for (let i = 0; peak / step > 4; i++) step = [1, 2, 5][i % 3] * 10 ** Math.floor(i / 3);
  return Array.from({ length: Math.max(1, Math.ceil(peak / step)) + 1 }, (_, i) => i * step);
}

export async function getDashboard(db, days) {
  const period = reportPeriod(days);
  const createdAt = { gte: period.start, lte: period.now };
  const customer = { isArchived: false };
  const active = { status: 'active', customer };
  const [customers, activeCount, plans, pending, newCustomers, newSubs, grouped] =
    await Promise.all([
      db.customer.count({ where: customer }),
      db.subscription.count({ where: active }),
      db.plan.count({ where: { isActive: true } }),
      db.payment.count({ where: { status: 'pending', customer } }),
      db.customer.findMany({ where: { ...customer, createdAt }, select: { createdAt: true } }),
      db.subscription.findMany({ where: { customer, createdAt }, select: { createdAt: true } }),
      db.subscription.groupBy({
        by: ['planId'], where: { ...active, planId: { not: null } },
        _count: { planId: true }, orderBy: { _count: { planId: 'desc' } }, take: 5,
      }),
    ]);
  const names = await db.plan.findMany({
    where: { id: { in: grouped.map((g) => g.planId) } }, select: { id: true, name: true },
  });
  const top = grouped.map((g) => ({
    id: g.planId, name: names.find((p) => p.id === g.planId)?.name, count: g._count.planId,
  }));
  return {
    customers, activeCount, plans, pending, top,
    created: newCustomers.length, subscriptions: newSubs.length,
    bars: buildBars(days, period, newCustomers, newSubs),
  };
}
