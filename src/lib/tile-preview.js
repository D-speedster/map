import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { gunzipSync } from 'node:zlib';

export function tileServiceError(buffer) {
  const text = buffer.subarray(0, 8192).toString('utf8').trim();
  const html = /^(?:<!doctype html[^>]*>\s*)?<html\b/i.test(text);
  const detail = html
    ? text.match(/<h4[^>]*>([^<]{1,500})<\/h4>/i)?.[1]?.trim() || 'GeoWebCache HTML response'
    : text.slice(0, 500);
  if (/^(?:\d{3}:\s*)?Problem communicating with GeoServer/i.test(detail)) {
    return { message: 'GeoWebCache نتوانست با سرور نقشه (GeoServer) ارتباط برقرار کند.', detail };
  }
  if (/^(?:\d{3}:\s*)?Mismatch uri/i.test(detail)) {
    return { message: 'سرویس مسیر کاشی را نپذیرفت. روش و قالب درخواست را بررسی کنید.', detail };
  }
  if (html) return { message: 'سرویس به‌جای کاشی، صفحهٔ HTML برگرداند.', detail };
  return null;
}

export function gridsetFallback(path, buffer) {
  if (buffer.length > 8192 || !/Unsupported gridset:\s*EPSG:3857\b/i.test(buffer.toString('utf8'))) return null;
  const alternate = path.replace('@EPSG:3857@', '@EPSG:900913@')
    .replace('?srs=EPSG%3A3857&', '?srs=EPSG%3A900913&');
  return alternate === path ? null : alternate;
}

// Limit the geometry sent to the browser independently of the raw response size.
export function vectorPreview(buffer) {
  try {
    const bytes = buffer[0] === 0x1f && buffer[1] === 0x8b
      ? gunzipSync(buffer, { maxOutputLength: 5 * 1024 * 1024 }) : buffer;
    const layers = Object.values(new VectorTile(new Pbf(bytes)).layers);
    if (!layers.length) return null;
    const preview = { layers: [], truncated: layers.length > 50 };
    let remaining = 20000;
    let features = 1000;
    for (const layer of layers.slice(0, 50)) {
      if (!layer.extent) return null;
      const paths = ['', '', '', ''];
      const scale = n => Math.round(n * 4096 / layer.extent);
      for (let i = 0; i < layer.length; i++) {
        if (features-- <= 0 || !remaining) {
          preview.truncated = true;
          break;
        }
        const feature = layer.feature(i);
        if (![1, 2, 3].includes(feature.type)) continue;
        for (const line of feature.loadGeometry()) {
          if (line.length > remaining) {
            remaining = 0;
            preview.truncated = true;
            break;
          }
          remaining -= line.length;
          const coords = line.map(p => scale(p.x) + ' ' + scale(p.y));
          if (!coords.length) continue;
          paths[feature.type] += feature.type === 1
            ? coords.map(point => 'M' + point + 'h1').join('')
            : 'M' + coords.join('L') + (feature.type === 3 ? 'Z' : '');
        }
      }
      preview.layers.push({ name: layer.name.slice(0, 120), count: layer.length,
        points: paths[1], lines: paths[2], polygons: paths[3] });
    }
    return preview;
  } catch {
    return null;
  }
}
