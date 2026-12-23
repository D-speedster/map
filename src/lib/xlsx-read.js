import { inflateRawSync } from 'node:zlib';

/**
 * خواندن شیت اول یک فایل xlsx به شکل ردیف‌های متنی: [{ A: '...', C: '...' }, ...]
 * فقط برای گزارش‌های ساده: فرمول، تاریخ قالب‌بندی‌شده و فایل رمزدار پشتیبانی نمی‌شود.
 */
const MAX_PART_BYTES = 60 * 1024 * 1024; // جلوی فایل‌های فشرده‌ی مخرب

function readParts(buffer) {
  const end = buffer.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (end < 0) throw new Error('not a zip file');
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const parts = new Map();
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw new Error('bad zip directory');
    const nameLength = buffer.readUInt16LE(at + 28);
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength);
    parts.set(name, { method: buffer.readUInt16LE(at + 10), size: buffer.readUInt32LE(at + 20), offset: buffer.readUInt32LE(at + 42) });
    at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return (name) => {
    const part = parts.get(name);
    if (!part) return null;
    const start = part.offset + 30 + buffer.readUInt16LE(part.offset + 26) + buffer.readUInt16LE(part.offset + 28);
    const data = buffer.subarray(start, start + part.size);
    if (part.method !== 0 && part.method !== 8) throw new Error('unsupported compression');
    return (part.method === 8 ? inflateRawSync(data, { maxOutputLength: MAX_PART_BYTES }) : data).toString('utf8');
  };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text) => text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
  if (name) return ENTITIES[name] ?? all;
  const code = parseInt(hex || dec, hex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});
// متن یک سلول ممکن است چند تکه باشد
const textOf = (xml) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => m[1]).join(''));

export function readFirstSheet(buffer) {
  const part = readParts(buffer);
  const sheet = part('xl/worksheets/sheet1.xml');
  if (!sheet) throw new Error('no sheet');
  const shared = [...(part('xl/sharedStrings.xml') || '').matchAll(/<si>(.*?)<\/si>/gs)].map((m) => textOf(m[1]));

  return [...sheet.matchAll(/<row\b[^>]*>(.*?)<\/row>/gs)].map(([, rowXml]) => {
    const row = {};
    for (const [, attributes, body] of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) {
      const column = /\br="([A-Z]+)\d+"/.exec(attributes)?.[1];
      if (!column || !body) continue;
      const type = /\bt="(\w+)"/.exec(attributes)?.[1];
      const value = /<v(?:\s[^>]*)?>([^<]*)<\/v>/.exec(body)?.[1] ?? '';
      row[column] = type === 'inlineStr' ? textOf(body) : type === 's' ? shared[Number(value)] ?? '' : decode(value);
    }
    return row;
  });
}
