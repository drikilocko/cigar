/**
 * QR code on a band → the brand's web page → its title and photo (like a link preview).
 * Public pages only: private / local addresses are refused, small pages, short timeout.
 */
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const cache = new Map();

function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return isPrivate(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

export async function safeUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const ips = net.isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((x) => x.address);
  if (ips.length === 0 || ips.some(isPrivate)) return null;
  return u;
}

const decode = (s) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();

function meta(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? '') : '';
}

export async function previewLink(raw) {
  const key = String(raw ?? '').trim().slice(0, 500);
  if (cache.has(key)) return { status: 200, body: cache.get(key) };
  let url = await safeUrl(key);
  if (!url) return { status: 400, body: { error: 'bad_url' } };
  let res;
  for (let hop = 0; hop < 4; hop++) {
    try {
      res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(7000), headers: { 'User-Agent': 'Mozilla/5.0 (link preview)', Accept: 'text/html' } });
    } catch {
      return { status: 502, body: { error: 'offline' } };
    }
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!loc) break;
    url = await safeUrl(new URL(loc, url).href);
    if (!url) return { status: 400, body: { error: 'bad_url' } };
  }
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) {
    const body = { found: false };
    cache.set(key, body);
    return { status: 200, body };
  }
  // Read at most ~400 KB: the head and the first headings are enough.
  const reader = res.body.getReader();
  let html = '';
  const dec = new TextDecoder();
  while (html.length < 400_000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  const title = meta(html, 'og:title') || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '');
  const h1 = decode((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').replace(/<[^>]+>/g, ' '));
  let image = meta(html, 'og:image') || meta(html, 'twitter:image');
  if (image) image = new URL(image, url).href.replace(/^http:/, 'https:');
  const body = {
    found: !!(title || h1),
    title: title.slice(0, 200),
    heading: h1.slice(0, 200),
    site: meta(html, 'og:site_name').slice(0, 80) || url.hostname.replace(/^www\./, ''),
    description: (meta(html, 'og:description') || meta(html, 'description')).slice(0, 300),
    image,
    url: url.href,
  };
  cache.set(key, body);
  return { status: 200, body };
}
