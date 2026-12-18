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
 *   GET    سابقه‌ی فاکتورهای پروژه (دوره، مبلغ، نوع، وضعیت پرداخت)              ← useProject (invoices)
 *   POST   صدور دستی فاکتور (باید در پنل کاربر هم دیده و قابل پرداخت شود)      ← issueInvoice
 *   POST   ثبت پرداخت دستی، لغو فاکتور پرداخت‌نشده                              ← payInvoice, cancelInvoice
 *   GET    مصرف روزانه در بازه‌ی تاریخ و سهم هر سرویس                         ← getUsage
 *   POST   ریست محدودیت روزانه (صفر کردن شمارنده‌ی مصرف امروز)                 ← resetDailyLimit
 */
import { useSyncExternalStore } from 'react';
import { applyPlanChange, sampleProjects, serviceBreakdown, usageSeries, withReserve } from './model';
import * as billing from './invoices';

const KEY = 'mapir-demo-projects-v3';
const listeners = new Set();
let cache = null;
let serverCache = null;

function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
}

function samples() {
  const day = today();
  return sampleProjects(day).map((p) => billing.withSampleInvoices(p, day));
}

function read() {
  if (cache) return cache;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) cache = JSON.parse(raw);
  } catch {
    cache = null;
  }
  if (!Array.isArray(cache)) cache = samples();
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
  if (!serverCache) serverCache = samples();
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
    invoices: [],
  };
  write([created, ...list]);
  return created;
}

export async function removeProject(code) {
  write(read().filter((p) => p.code !== code));
}

export async function changePlan(code, change, day) {
  let result = null;
  update(code, (p) => {
    const current = withReserve(p, day);
    const next = applyPlanChange(current, change, day);
    result = { ...next, invoices: billing.invoicesAfterPlanChange(current, next, change, day) };
    return result;
  });
  return result;
}

export async function cancelReserve(code) {
  update(code, (p) => ({ ...p, invoices: billing.cancelReserveInvoice(p), reserved: null }));
}

/** صدور دستی فاکتور. خروجی: فاکتور تازه. */
export async function issueInvoice(code, draft, day) {
  let invoice = null;
  update(code, (p) => {
    const next = billing.issueInvoice(withReserve(p, day), draft, day);
    [invoice] = next.invoices;
    return next;
  });
  return invoice;
}

export async function payInvoice(code, id, payment, day) {
  update(code, (p) => billing.payInvoice(withReserve(p, day), id, payment, day));
}

export async function cancelInvoice(code, id) {
  update(code, (p) => billing.cancelInvoice(p, id));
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
  write(samples());
}
