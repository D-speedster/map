import { isPngBuffer } from '@/lib/google-tiles-validation';

// Some raster endpoints return generic binary headers. Prefer the actual image signature.
export function getTileImagePayload(buffer, contentType) {
  let type = contentType;
  if (isPngBuffer(buffer)) {
    type = 'image/png';
  } else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    type = 'image/jpeg';
  } else if (!type.startsWith('image/')) {
    return null;
  }

  return { responseKind: 'image', contentType: type, base64Data: buffer.toString('base64') };
}
