/**
 * محدودکننده نرخ درخواست (Rate Limiter) درون‌حافظه‌ای سمت سرور
 */

const rateStore = new Map();

const DEFAULT_WINDOW_MS = 60 * 1000;
const DEFAULT_MAX_REQUESTS = 30;

function cleanupExpired(now) {
  for (const [key, entry] of rateStore.entries()) {
    if (now >= entry.resetAt) {
      rateStore.delete(key);
    }
  }
}

export function checkRateLimit(identifier, { windowMs = DEFAULT_WINDOW_MS, maxRequests = DEFAULT_MAX_REQUESTS } = {}) {
  const now = Date.now();
  if (rateStore.size > 500) {
    cleanupExpired(now);
  }

  const existing = rateStore.get(identifier);
  if (!existing || now >= existing.resetAt) {
    rateStore.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, remaining: maxRequests - existing.count, retryAfterSeconds: 0 };
}
