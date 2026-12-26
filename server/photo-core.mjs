import { shopPhoto } from './shop-core.mjs';
/**
 * Photo of a cigar by name, from Openverse (openly licensed photos, mostly Flickr).
 * With OPENVERSE_CLIENT_ID / OPENVERSE_CLIENT_SECRET (free account) ~10 000 searches a day,
 * without them 10 a day. Only photos whose title names the brand and the line are kept.
 */
const API = 'https://api.openverse.org/v1';
const cache = new Map();
let token = { value: '', until: 0 };

async function bearer() {
  const id = process.env.OPENVERSE_CLIENT_ID;
  const secret = process.env.OPENVERSE_CLIENT_SECRET;
  if (!id || !secret) return '';
  if (token.value && Date.now() < token.until) return token.value;
  const res = await fetch(`${API}/auth_tokens/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  const j = res?.ok ? await res.json().catch(() => null) : null;
  if (!j?.access_token) return '';
  token = { value: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 60_000 };
  return token.value;
}

const GENERIC = new Set(['de', 'la', 'el', 'y', 'the', 'no', 'and', 'del', 'cigar', 'cigars', 'cigare', 'cigares', 'pack', 'box']);
const words = (s) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !GENERIC.has(w));

async function openversePhoto(brand, line) {
  const b = words(brand);
  const l = words(line).filter((w) => !b.includes(w));
  if (b.length === 0) return { status: 400, body: { error: 'no_name' } };
  const key = [...b, ...l].join(' ');
  if (cache.has(key)) return { status: 200, body: cache.get(key) };
  const auth = await bearer();
  const q = new URLSearchParams({ q: [...b, ...l].join(' '), page_size: '20', mature: 'false' });
  let res;
  try {
    res = await fetch(`${API}/images/?${q}`, { headers: auth ? { Authorization: `Bearer ${auth}` } : {}, signal: AbortSignal.timeout(4500) });
  } catch {
    return { status: 502, body: { error: 'offline' } };
  }
  if (res.status === 429) return { status: 429, body: { error: 'rate_limited' } };
  const j = await res.json().catch(() => null);
  // The title must name the brand and, when we know it, at least one word of the line.
  const results = j?.results ?? [];
  const hasBrand = (r) => { const t = new Set(words(r.title)); return b.every((w) => t.has(w)); };
  const exact = results.find((r) => hasBrand(r) && (l.length === 0 || l.some((w) => new Set(words(r.title)).has(w))));
  // No photo of this model: fall back to a photo of the same brand, flagged as another model.
  let hit = exact;
  if (!hit && l.length) {
    hit = results.find(hasBrand);
    if (!hit) {
      const r2 = await fetch(`${API}/images/?${new URLSearchParams({ q: b.join(' ') + ' cigar', page_size: '20', mature: 'false' })}`, { headers: auth ? { Authorization: `Bearer ${auth}` } : {}, signal: AbortSignal.timeout(4000) }).catch(() => null);
      const j2 = r2 && r2.ok ? await r2.json().catch(() => null) : null;
      hit = (j2?.results ?? []).find(hasBrand);
    }
  }
  const body = hit
    ? {
        found: true,
        sameModel: hit === exact,
        // The thumbnail is resized by Openverse: much faster than the original photo.
        image: hit.thumbnail || hit.url,
        credit: [hit.creator, `${String(hit.license ?? '').toUpperCase()} ${hit.license_version ?? ''}`.trim()].filter(Boolean).join(' · '),
        source: hit.foreign_landing_url ?? '',
      }
    : { found: false };
  cache.set(key, body);
  return { status: 200, body };
}

/** Shop photo (exact model, with its price) first, then Openverse, then a photo of the same brand. */
export async function findPhoto(brand, line) {
  // Openverse is off for now (OPENVERSE=on turns it back on): shop photos only.
  const openOn = String(process.env.OPENVERSE ?? '').toLowerCase() === 'on';
  const [shop, open] = await Promise.all([
    shopPhoto(brand, line).catch(() => ({ found: false })),
    openOn ? openversePhoto(brand, line).catch(() => ({ status: 502, body: { found: false } })) : { status: 200, body: { found: false } },
  ]);
  const o = open.body ?? {};
  const fromShop = shop.found
    ? { found: true, sameModel: shop.sameModel, image: shop.image, credit: shop.shop, source: shop.url, priceEur: shop.priceEur, priceBoxEur: shop.priceBoxEur, shop: shop.shop, shopName: shop.name }
    : null;
  if (fromShop?.sameModel) return { status: 200, body: fromShop };
  if (o.found && o.sameModel) return { status: 200, body: o };
  if (fromShop) return { status: 200, body: fromShop };
  return open.body ? open : { status: 200, body: { found: false } };
}
