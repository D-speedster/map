/**
 * تنظیمات مرکزی ارتباط با APIهای Map.ir
 * دامنه پایه باید از طریق متغیر محیطی MAP_IR_BASE_URL در .env یا .env.local مشخص شود.
 */

export const MAP_IR_TIMEOUT_MS = 15000;

export function getMapIrBaseUrl() {
  const raw = process.env.MAP_IR_BASE_URL;
  if (!raw || typeof raw !== 'string') return '';

  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return trimmed;
  } catch {
    return '';
  }
}
