/**
 * MVP test: photo + price of a cigar from The House of Cigars' public product search.
 * Only called during a scan (one query per cigar, cached). Turn off with SHOP_SEARCH=off.
 */
const BASE = 'https://www.thehouseofcigars.co.uk/wp-json/wc/store/v1/products';
const GBP_TO_EUR = 1.17;
const cache = new Map();

const GENERIC = new Set(['de', 'la', 'el', 'y', 'the', 'no', 'and', 'del', 'cigar', 'cigars', 'cigare', 'cigares', 'single']);
const words = (s) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&#?\w+;/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !GENERIC.has(w));
const MULTI = /sampler|selection|gift|collection|pack|box of|tin of|\b\d+\s*cigars\b/i;
const decode = (s) => String(s ?? '').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

async function search(q) {
  const res = await fetch(`${BASE}?${new URLSearchParams({ search: q, per_page: '20' })}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (SeaCave MVP)' },
    signal: AbortSignal.timeout(3500),
  });
  if (!res.ok) return [];
  const j = await res.json().catch(() => []);
  return Array.isArray(j) ? j : [];
}

/** { found, image, name, url, priceEur, sameModel } or { found: false }. */
export async function shopPhoto(brand, line) {
  if (String(process.env.SHOP_SEARCH ?? '').toLowerCase() === 'off') return { found: false };
  const b = words(brand);
  const l = words(line).filter((w) => !b.includes(w));
  if (!b.length) return { found: false };
  const key = [...b, ...l].join(' ');
  if (cache.has(key)) return cache.get(key);
  const has = (p, ws) => { const t = new Set(words(decode(p.name))); return ws.every((w) => t.has(w)); };
  const ofBrand = (list) => list.filter((p) => p.images?.[0]?.src && has(p, b));
  let brandOk = [];
  try {
    // The shop's search is literal ("joya de nicaragua", not "joya nicaragua"): send the real words.
    const fold = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const firstLine = fold(line).split(' ').filter((w) => !GENERIC.has(w.toLowerCase())).slice(0, 2).join(' ');
    brandOk = ofBrand(await search(`${fold(brand)} ${firstLine}`.trim()));
    // Retry with the brand only and pick the closest name ourselves.
    if (!brandOk.length && l.length) brandOk = ofBrand(await search(fold(brand)));
  } catch {
    return { found: false };
  }
  // Best: the most line words in the name, single cigars before samplers.
  const score = (p) => { const t = new Set(words(decode(p.name))); return l.filter((w) => t.has(w)).length * 2 - (MULTI.test(decode(p.name)) ? 1 : 0); };
  const best = brandOk.sort((x, y) => score(y) - score(x))[0];
  const hits = best ? l.filter((w) => new Set(words(decode(best.name))).has(w)).length : 0;
  const body = best
    ? {
        found: true,
        image: best.images[0].thumbnail || best.images[0].src,
        name: decode(best.name),
        url: best.permalink,
        priceEur: Math.round((+best.prices?.price || 0) / 10 ** (best.prices?.currency_minor_unit ?? 2) * GBP_TO_EUR * 100) / 100 || undefined,
        // Same model when at least half of the line words are in the shop's name.
        sameModel: l.length === 0 || hits >= Math.ceil(l.length / 2),
      }
    : { found: false };
  cache.set(key, body);
  return body;
}
