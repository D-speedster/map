export const TEHRAN_TZ = 'Asia/Tehran';

const tzFormatters = new Map();
function getTzFormatter(timeZone) {
  if (!tzFormatters.has(timeZone)) {
    tzFormatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }
  return tzFormatters.get(timeZone);
}

function tzOffsetMs(timestamp, timeZone) {
  const base = Math.floor(timestamp / 1000) * 1000;
  const parts = {};
  for (const p of getTzFormatter(timeZone).formatToParts(new Date(base))) {
    parts[p.type] = p.value;
  }
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtc - base;
}

/** تبدیل زمان محلی (بدون offset) در یک منطقه‌ی زمانی به Date واقعی؛ ساعت تابستانی‌های قدیم ایران هم لحاظ می‌شود. */
function zonedTimeToDate(fields, timeZone) {
  const naiveUtc = Date.UTC(fields.y, fields.m - 1, fields.d, fields.h, fields.mi, fields.s, fields.ms);
  let result = naiveUtc - tzOffsetMs(naiveUtc, timeZone);
  const corrected = naiveUtc - tzOffsetMs(result, timeZone);
  if (corrected !== result) result = corrected;
  return new Date(result);
}

const DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/**
 * تاریخ خروجی PostgreSQL را می‌خواند.
 * - اگر offset داشته باشد (timestamptz) همان مبناست.
 * - اگر نداشته باشد، بر اساس timezone انتخابی (tehran | utc) تفسیر می‌شود.
 * خروجی: Date | null (خالی) | undefined (نامعتبر)
 */
export function parseSourceDate(raw, timezone = 'tehran') {
  const value = String(raw ?? '').trim();
  if (!value) return null;

  const m = DATE_RE.exec(value);
  if (!m) return undefined;

  const fields = {
    y: Number(m[1]),
    m: Number(m[2]),
    d: Number(m[3]),
    h: Number(m[4] || 0),
    mi: Number(m[5] || 0),
    s: Number(m[6] || 0),
    ms: m[7] ? Number(m[7].slice(0, 3).padEnd(3, '0')) : 0,
  };

  if (fields.y < 1000 || fields.y > 3798 || fields.m < 1 || fields.m > 12 || fields.d < 1 || fields.d > 31 || fields.h > 23 || fields.mi > 59 || fields.s > 59) {
    return undefined;
  }

  // بررسی وجود واقعی روز (مثلاً 2025-02-30 نامعتبر است)
  const probe = new Date(Date.UTC(fields.y, fields.m - 1, fields.d));
  if (probe.getUTCMonth() !== fields.m - 1 || probe.getUTCDate() !== fields.d) return undefined;

  const offsetRaw = m[8];
  if (offsetRaw) {
    let offsetMs = 0;
    if (offsetRaw.toUpperCase() !== 'Z') {
      const sign = offsetRaw[0] === '-' ? -1 : 1;
      const digits = offsetRaw.slice(1).replace(':', '');
      const oh = Number(digits.slice(0, 2));
      const om = Number(digits.slice(2, 4) || 0);
      if (oh > 23 || om > 59) return undefined;
      offsetMs = sign * (oh * 60 + om) * 60 * 1000;
    }
    const naiveUtc = Date.UTC(fields.y, fields.m - 1, fields.d, fields.h, fields.mi, fields.s, fields.ms);
    return new Date(naiveUtc - offsetMs);
  }

  if (timezone === 'utc') {
    return new Date(Date.UTC(fields.y, fields.m - 1, fields.d, fields.h, fields.mi, fields.s, fields.ms));
  }
  return zonedTimeToDate(fields, TEHRAN_TZ);
}
