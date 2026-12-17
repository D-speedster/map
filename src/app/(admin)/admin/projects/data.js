'use client';

/**
 * لایه‌ی داده‌ی «پروژه‌ها و توکن‌ها»
 *
 * الان نسخه‌ی نمایشی است: داده‌ها ساختگی‌اند و فقط تا بسته شدن تب مرورگر (sessionStorage) می‌مانند.
 * صفحه‌ها فقط از توابع همین فایل استفاده می‌کنند؛ برای اتصال به بک‌اند Map.ir کافی است بدنه‌ی
 * همین توابع با فراخوانی API جایگزین شود و صفحه‌ها دست نمی‌خورند.
 *
 * APIهایی که از سمت Map.ir لازم است:
 *   GET    پروژه‌ها (فهرست، با کاربر، پلن، اعتبار، مصرف امروز، وضعیت فاکتور)  ← useProjects
 *   GET    یک پروژه با طرح فعال و رزرو و کلیدها                              ← useProject
 *   POST   ساخت / ویرایش / توقف / حذف پروژه                                   ← saveProject, removeProject
 *   POST   تمدید یا ارتقاء طرح (فوری یا رزرو)، لغو طرح رزرو                   ← changePlan, cancelReserve
 *   POST   ساخت، تازه کردن و لغو کلید دسترسی                                  ← saveProject (tokens)
 *   GET    مصرف روزانه در بازه‌ی تاریخ و سهم هر سرویس                         ← getUsage
 *   POST   ریست محدودیت روزانه (صفر کردن شمارنده‌ی مصرف امروز)                 ← resetDailyLimit
 */
import { useSyncExternalStore } from 'react';
import { applyPlanChange, sampleProjects, serviceBreakdown, usageSeries, withReserve } from './model';

const KEY = 'mapir-demo-projects-v2';
const listeners = new Set();
let cache = null;
let serverCache = null;

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
}

function read() {
  if (cache) return cache;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) cache = JSON.parse(raw);
  } catch {
    cache = null;
  }
  if (!Array.isArray(cache)) cache = sampleProjects(today());
  return cache;
}

function write(next) {
  cache = next;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // فضای ذخیره در دسترس نیست؛ داده فقط تا بارگذاری بعدی می‌ماند
  }
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function serverSnapshot() {
  if (!serverCache) serverCache = sampleProjects(today());
  return serverCache;
}

/** همه‌ی پروژه‌ها؛ اگر طرح فعال تمام شده باشد طرح رزرو جای آن می‌نشیند. */
export function useProjects(day) {
  const list = useSyncExternalStore(subscribe, read, serverSnapshot);
  return list.map((p) => withReserve(p, day));
}

export function useProject(code, day) {
  return useProjects(day).find((p) => String(p.code) === String(code)) || null;
}

function update(code, fn) {
  write(read().map((p) => (p.code === code ? fn(p) : p)));
}

/** ساخت یا ویرایش پروژه. خروجی: پروژه‌ی ذخیره‌شده. */
export async function saveProject(project) {
  if (project.code) {
    update(project.code, () => project);
    return project;
  }
  const list = read();
  const created = {
    ...project,
    code: Math.max(0, ...list.map((p) => p.code)) + 1,
    enabled: true,
    used: 0,
    tokens: [],
    reserved: null,
  };
  write([created, ...list]);
  return created;
}

export async function removeProject(code) {
  write(read().filter((p) => p.code !== code));
}

export async function changePlan(code, change, day) {
  let result = null;
  update(code, (p) => (result = applyPlanChange(withReserve(p, day), change, day)));
  return result;
}

export async function cancelReserve(code) {
  update(code, (p) => ({ ...p, reserved: null }));
}

/** صفر کردن شمارنده‌ی مصرف امروز؛ پروژه دوباره تا سقف روزانه‌ی پلن درخواست می‌گیرد. */
export async function resetDailyLimit(code) {
  update(code, (p) => ({ ...p, used: 0 }));
}

/** مصرف روزانه‌ی بازه و سهم هر سرویس. */
export async function getUsage(project, from, to, day) {
  const series = usageSeries(project, from, to, day);
  const total = series.reduce((sum, r) => sum + r.value, 0);
  return { series, total, services: serviceBreakdown(project, total) };
}

/** برگرداندن داده‌ی نمایشی به حالت اول. */
export function resetDemo() {
  write(sampleProjects(today()));
}
