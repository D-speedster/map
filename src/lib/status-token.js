import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

function key() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret?.trim() || secret === 'GENERATE_LOCAL_SECRET') throw new Error('Missing encryption secret');
  return hkdfSync('sha256', secret, '', 'mapir/service-status/token/v1', 32);
}

export function normalizeStatusToken(input) {
  const value = typeof input === 'string' ? input.trim() : '';
  return /^[\x21-\x7e]{1,8192}$/.test(value) ? value : '';
}

export function sealToken(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

function openToken(ciphertext) {
  const bytes = Buffer.from(ciphertext, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}

export async function resolveStatusToken(db) {
  const saved = await db.serviceStatusToken.findUnique({ where: { id: 1 } });
  const fallback = normalizeStatusToken(process.env.MAP_IR_STATUS_TOKEN);
  let token = fallback;
  let unreadable = false;
  if (saved) {
    try {
      token = openToken(saved.ciphertext);
    } catch {
      token = '';
      unreadable = true;
    }
  }
  // Only config is safe to include in a response.
  return { token, config: {
    serverToken: !!token, panelToken: !!saved, hasFallback: !!fallback,
    unreadable, updatedAt: saved?.updatedAt || null,
  } };
}

export async function changeStatusToken(db, user, input) {
  if (!user?.id || user.role !== 'Administrator') return 403;
  const remove = input === null;
  const value = normalizeStatusToken(input);
  if (!remove && !value) return 400;
  const ciphertext = remove ? null : sealToken(value);
  await db.$transaction([
    remove ? db.serviceStatusToken.deleteMany({ where: { id: 1 } }) :
      db.serviceStatusToken.upsert({ where: { id: 1 }, create: { id: 1, ciphertext }, update: { ciphertext } }),
    db.auditLog.create({ data: {
      action: remove ? 'status_token_removed' : 'status_token_updated',
      entityType: 'ServiceStatusToken', entityId: '1', adminUserId: user.id,
    } }),
  ]);
  return 200;
}
