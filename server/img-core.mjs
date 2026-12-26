/**
 * A web photo saved into the app: fetched by the server (no CORS limits), checked, resized to
 * ≤ 640 px and re-encoded as a light WebP (~20–40 kB, still sharp on a phone).
 */
import sharp from 'sharp';

import { safeUrl } from './link-core.mjs';

const MAX_IN = 6 * 1024 * 1024;

export async function webpOf(raw) {
  let url = await safeUrl(raw);
  if (!url) return { status: 400, error: 'bad_url' };
  let res;
  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (SeaCave MVP)', Accept: 'image/*' }, signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!res) return { status: 502, error: 'offline' };
    const loc = res.status >= 300 && res.status < 400 && res.headers.get('location');
    if (!loc) break;
    url = await safeUrl(new URL(loc, url).href);
    if (!url) return { status: 400, error: 'bad_url' };
  }
  if (!res.ok) return { status: 502, error: 'upstream' };
  if (!String(res.headers.get('content-type') ?? '').startsWith('image/')) return { status: 415, error: 'not_image' };
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_IN) return { status: 413, error: 'too_big' };
  try {
    const out = await sharp(buf, { limitInputPixels: 40e6 }).rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 72, effort: 4 }).toBuffer();
    return { status: 200, body: out };
  } catch {
    return { status: 415, error: 'not_image' };
  }
}
