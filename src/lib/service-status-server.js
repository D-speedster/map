/**
 * بخش سرور پایش سرویس‌ها: خواندن تاریخچه از دیتابیس و ثبت نتیجه‌ها.
 */
import { getMapIrBaseUrl } from '@/config/mapApi';
import {
  AVAILABLE_OUTCOMES,
  NEUTRAL_OUTCOMES,
  PROBES,
  PROBE_IDS,
  RETENTION_DAYS,
  overallState,
} from '@/lib/service-status';

export const HISTORY_LENGTH = 40;

/** توکن سمت سرور برای بررسی خودکار؛ در .env با MAP_IR_STATUS_TOKEN تنظیم می‌شود. */
export function getStatusToken() {
  const raw = process.env.MAP_IR_STATUS_TOKEN;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : '';
}

function uptimeFrom(rows) {
  let relevant = 0;
  let available = 0;
  for (const r of rows) {
    if (NEUTRAL_OUTCOMES.has(r.outcome)) continue;
    relevant += r._count;
    if (AVAILABLE_OUTCOMES.has(r.outcome)) available += r._count;
  }
  return relevant ? (available / relevant) * 100 : null;
}

export async function loadStatusOverview(prisma, now = new Date()) {
  const dayAgo = new Date(now.getTime() - 24 * 3600e3);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600e3);

  const [day, week, latency, histories, problems, lastRun] = await Promise.all([
    prisma.serviceCheck.groupBy({ by: ['serviceId', 'outcome'], where: { checkedAt: { gte: dayAgo } }, _count: true }),
    prisma.serviceCheck.groupBy({ by: ['serviceId', 'outcome'], where: { checkedAt: { gte: weekAgo } }, _count: true }),
    prisma.serviceCheck.groupBy({
      by: ['serviceId'],
      where: { checkedAt: { gte: dayAgo }, outcome: { in: [...AVAILABLE_OUTCOMES] } },
      _avg: { durationMs: true },
    }),
    Promise.all(
      PROBE_IDS.map((serviceId) =>
        prisma.serviceCheck.findMany({
          where: { serviceId },
          orderBy: { checkedAt: 'desc' },
          take: HISTORY_LENGTH,
          select: { outcome: true, statusCode: true, durationMs: true, message: true, checkedAt: true },
        })
      )
    ),
    Promise.all(
      PROBE_IDS.map((serviceId) =>
        prisma.serviceCheck.findFirst({
          where: { serviceId, outcome: { notIn: [...AVAILABLE_OUTCOMES, ...NEUTRAL_OUTCOMES] } },
          orderBy: { checkedAt: 'desc' },
          select: { outcome: true, statusCode: true, message: true, checkedAt: true },
        })
      )
    ),
    prisma.serviceCheck.findFirst({
      orderBy: { checkedAt: 'desc' },
      select: { checkedAt: true, triggeredBy: { select: { fullName: true } } },
    }),
  ]);

  const services = PROBES.map((p, i) => {
    const history = histories[i];
    const avg = latency.find((r) => r.serviceId === p.id)?._avg?.durationMs;
    return {
      id: p.id,
      name: p.name,
      enName: p.enName,
      category: p.category,
      latest: history[0] || null,
      history: [...history].reverse(),
      uptime24h: uptimeFrom(day.filter((r) => r.serviceId === p.id)),
      uptime7d: uptimeFrom(week.filter((r) => r.serviceId === p.id)),
      avgLatency24h: avg == null ? null : Math.round(avg),
      lastProblem: problems[i],
    };
  });

  return {
    services,
    overall: overallState(services.map((s) => s.latest?.outcome)),
    lastRunAt: lastRun?.checkedAt || null,
    lastRunBy: lastRun?.triggeredBy?.fullName || null,
    config: { baseUrl: !!getMapIrBaseUrl(), serverToken: !!getStatusToken() },
  };
}

export async function saveRun(prisma, results, { runId, triggeredById, now = new Date() }) {
  await prisma.$transaction([
    prisma.serviceCheck.createMany({
      data: results.map((r) => ({
        runId,
        serviceId: r.serviceId,
        outcome: r.outcome,
        statusCode: r.statusCode,
        durationMs: r.durationMs,
        message: r.message,
        triggeredById,
        checkedAt: now,
      })),
    }),
    prisma.serviceCheck.deleteMany({
      where: { checkedAt: { lt: new Date(now.getTime() - RETENTION_DAYS * 24 * 3600e3) } },
    }),
  ]);
}
