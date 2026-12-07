/**
 * تبدیل دقیق تاریخ میلادی و شمسی (جلالی) بدون وابستگی خارجی
 */

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
  1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
];

function div(a, b) {
  return ~~(a / b);
}

function mod(a, b) {
  return a - ~~(a / b) * b;
}

function jalCal(jy) {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jm;
  let jump;
  let leap;
  let n;
  let i;

  if (jy < jp || jy >= BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalaali year ${jy}`);
  }

  for (i = 1; i < bl; i += 1) {
    jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy, gm, gd) {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm;
  let jd;
  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function isLeapJalaaliYear(jy) {
  return jalCal(jy).leap === 0;
}

export function jalaaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  if (isLeapJalaaliYear(jy)) return 30;
  return 29;
}

export function toJalaali(gy, gm, gd) {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy, jm, jd) {
  return d2g(j2d(jy, jm, jd));
}

export function isoToJalaali(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const gy = Number(match[1]);
  const gm = Number(match[2]);
  const gd = Number(match[3]);
  return toJalaali(gy, gm, gd);
}

export function jalaaliToIso(jy, jm, jd) {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return `${String(gy).padStart(4, '0')}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}

export function getJalaaliFirstDayWeekday(jy, jm) {
  const { gy, gm, gd } = toGregorian(jy, jm, 1);
  // JS getDay(): 0=Sun..6=Sat -> Persian week index: 0=Sat, 1=Sun, ..., 6=Fri
  const jsDay = new Date(gy, gm - 1, gd).getDay();
  return (jsDay + 1) % 7;
}

export function toPersianDigits(val) {
  return String(val).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

const TEHRAN_OFFSET_MS = 3.5 * 60 * 60 * 1000;

export function getTehranGregorianDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function getTehranTodayJalaali(now = new Date()) {
  const isoDate = getTehranGregorianDateString(now);
  const j = isoToJalaali(isoDate);
  return { ...j, isoDate };
}

export function getTehranJalaaliFromDate(date) {
  const isoDate = getTehranGregorianDateString(date);
  if (!isoDate) return null;
  const j = isoToJalaali(isoDate);
  return j ? { ...j, isoDate } : null;
}

/**
 * تبدیل ماه و سال شمسی به بازه دقیق UTC معادل در منطقه زمانی Asia/Tehran
 */
export function getJalaaliMonthUtcRange(jy, jm) {
  const daysInMonth = jalaaliMonthLength(jy, jm);
  const startG = toGregorian(jy, jm, 1);
  const endG = toGregorian(jy, jm, daysInMonth);

  const startUtc = new Date(
    Date.UTC(startG.gy, startG.gm - 1, startG.gd, 0, 0, 0, 0) - TEHRAN_OFFSET_MS
  );
  const endUtc = new Date(
    Date.UTC(endG.gy, endG.gm - 1, endG.gd, 23, 59, 59, 999) - TEHRAN_OFFSET_MS
  );

  const startIso = `${String(startG.gy).padStart(4, '0')}-${String(startG.gm).padStart(2, '0')}-${String(startG.gd).padStart(2, '0')}`;
  const endIso = `${String(endG.gy).padStart(4, '0')}-${String(endG.gm).padStart(2, '0')}-${String(endG.gd).padStart(2, '0')}`;

  return { startUtc, endUtc, daysInMonth, startIso, endIso };
}

/**
 * محاسبه تعداد روز باقیمانده تا تاریخ انقضا بر اساس امروز در منطقه زمانی Asia/Tehran
 */
export function computeRemainingDaysTehran(endDate, now = new Date()) {
  const todayIso = getTehranGregorianDateString(now);
  const endIso = getTehranGregorianDateString(endDate);
  if (!todayIso || !endIso) return null;

  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const endMs = Date.parse(`${endIso}T00:00:00Z`);
  return Math.round((endMs - todayMs) / (1000 * 60 * 60 * 24));
}
