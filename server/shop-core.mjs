/**
 * MVP test: photo + price of a cigar from public cigar-shop product searches (WooCommerce
 * Store API), queried in parallel. Only called during a scan, one query per cigar, cached.
 * Turn off with SHOP_SEARCH=off.
 */
const SHOPS = [
  { name: 'The House of Cigars', base: 'https://www.thehouseofcigars.co.uk', toEur: 1 / 0.85 }, // GBP
  { name: 'Cigars Daily', base: 'https://cigarsdaily.com', toEur: 1 / 1.08 }, // USD
  // No open search: its sitemap lists the products, each page holds the photo and every pack price.
  // Search page of an osCommerce shop: every tile has the name, the photo and the price.
  { name: 'Simply Cigars', base: 'https://www.simplycigars.co.uk', toEur: 1 / 0.85, kind: 'tiles', wait: 4000 }, // GBP
  { name: 'MokaCigar', base: 'https://www.mokacigar.com', toEur: 1 / 0.85, kind: 'sitemap', wait: 5000 }, // GBP
  // Not here: cigarshopworld.com blocks the caller's address after ~15 searches (anti-bot firewall).
  // The box-count support below is kept for shops that sell boxes only.
];

/** Cigars in a box named « … (10) » or « … (5×3) »; 0 when not said. */
const boxCount = (name) => {
  const m = decode(name).match(/\((\d+)\s*(?:[x×]\s*(\d+))?\)/i);
  return m ? +m[1] * (m[2] ? +m[2] : 1) : 0;
};
const cache = new Map();

const GENERIC = new Set(['de', 'la', 'el', 'y', 'the', 'no', 'and', 'del', 'cigar', 'cigars', 'cigare', 'cigares', 'single', 'natural', 'maduro']);
const decode = (s) => String(s ?? '').replace(/&#215;/g, 'x').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const words = (s) =>
  decode(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !GENERIC.has(w));
const fold = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const MULTI = /sampler|selection|gift|collection|pack|box of|tin of|\b\d+\s*cigars\b/i;

async function search(shop, q) {
  const res = await fetch(`${shop.base}/wp-json/wc/store/v1/products?${new URLSearchParams({ search: q, per_page: '20' })}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (SeaCave MVP)' },
    signal: AbortSignal.timeout(shop.wait ?? 2500),
  });
  if (!res.ok) return [];
  const j = await res.json().catch(() => []);
  return Array.isArray(j) ? j : [];
}

const money = (p, key) => {
  const v = +(key ? p.prices?.price_range?.[key] : p.prices?.price) || 0;
  return v / 10 ** (p.prices?.currency_minor_unit ?? 2);
};

const UA = { 'User-Agent': 'Mozilla/5.0 (SeaCave MVP)' };
const slugIndex = new Map(); // base → { at, list: [{ url, words }] }

/** Product URLs from the shop's sitemap, kept 12 h. */
async function productIndex(shop) {
  const hit = slugIndex.get(shop.base);
  if (hit && Date.now() - hit.at < 12 * 3600e3) return hit.list;
  const res = await fetch(`${shop.base}/sitemap.xml`, { headers: UA, signal: AbortSignal.timeout(4000) });
  if (!res.ok) return hit?.list ?? [];
  const xml = await res.text();
  const list = [...xml.matchAll(/<loc>([^<]*\/product\/([^<\/]+))<\/loc>/g)].map((m) => ({ url: m[1], words: new Set(words(m[2].replace(/-/g, ' '))) }));
  slugIndex.set(shop.base, { at: Date.now(), list });
  return list;
}

/** Cigars in a pack named « Box of 10 », « Cabinet of 25 », « Pack of 3 »; 1 for a single. */
const packCount = (name) => {
  if (/single/i.test(name)) return 1;
  const m = name.match(/of\s+(\d+)/i);
  return m ? +m[1] : 0;
};

async function searchSitemap(shop, b, l) {
  const ranked = (await productIndex(shop))
    .filter((p) => b.every((w) => p.words.has(w)))
    .map((p) => {
      const hits = l.filter((w) => p.words.has(w)).length;
      return { ...p, hits, score: hits * 2 - 0.2 * Math.max(0, p.words.size - b.length - hits) };
    })
    .sort((x, y) => y.score - x.score);
  const top = ranked[0];
  if (!top) return [];
  const res = await fetch(top.url, { headers: UA, signal: AbortSignal.timeout(shop.wait ?? 3500) });
  if (!res.ok) return [];
  const html = await res.text();
  let prod;
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      prod = (Array.isArray(d) ? d : d['@graph'] ?? [d]).find((x) => x['@type'] === 'Product') ?? prod;
    } catch {}
  }
  // Out-of-stock pages carry no Product data: take the main photo and the title from the page.
  const image = (Array.isArray(prod?.image) ? prod.image[0] : prod?.image) || html.match(/image:"(https:[^"]*main__preview[^"]*)"/)?.[1];
  const name = prod?.name || html.match(/<title>([^<|]*?)(?:\s+[-|–]\s+[^<]*)?<\/title>/)?.[1];
  if (!image || !name) return [];
  // Pack prices of this product: the first « variants:[…] » block of the page data.
  const at = html.indexOf('variants:[');
  const block = at < 0 ? '' : html.slice(at, html.indexOf('}]', at) + 2);
  const packs = [...block.matchAll(/name:"([^"]+)",sku:"[^"]*",price:"([\d.]+)"/g)]
    .map((m) => ({ n: packCount(m[1]), price: +m[2] }))
    .filter((v) => v.n > 0 && v.price > 0);
  const single = packs.find((v) => v.n === 1);
  const box = packs.filter((v) => v.n > 1).sort((x, y) => y.n - x.n)[0];
  const unit = single ? single.price : box ? box.price / box.n : +prod?.offers?.price || 0;
  const eur = (v) => Math.round(v * shop.toEur * 100) / 100 || undefined;
  return [{
    score: top.score,
    sameModel: l.length === 0 || top.hits >= Math.ceil(l.length * 0.75),
    image: String(image).replace(/preset=large&w=1000/, 'preset=medium&w=600'),
    name: decode(name),
    url: prod?.offers?.url || top.url,
    shop: shop.name,
    priceEur: eur(unit),
    priceBoxEur: box ? eur(box.price) : undefined,
  }];
}

const PACK_WORDS = new Set(['box', 'boxes', 'cabinet', 'pack', 'packs', 'single', 'singles', 'of', 's', 'tin', 'tins', 'slb']);
/** Cigars in « … Single Cigar », « … 1's », « Pack of 3 », « Box of 25 »; 0 when not said. */
const tileCount = (name) => {
  if (/single|\b1's\b/i.test(name)) return 1;
  const m = name.match(/(?:of|x)\s*(\d+)\b/i) || name.match(/\b(\d+)'s\b/i);
  return m ? +m[1] : 0;
};

async function searchTiles(shop, brand, line, b, l) {
  const q = `${fold(brand)} ${fold(line)}`.trim();
  const res = await fetch(`${shop.base}/advanced_search_result.php?${new URLSearchParams({ keywords: q })}`, {
    headers: UA,
    signal: AbortSignal.timeout(shop.wait ?? 4000),
  });
  if (!res.ok) return [];
  const buf = await res.arrayBuffer();
  let html;
  try { html = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { html = new TextDecoder('windows-1252').decode(buf); }
  const tiles = [...html.matchAll(/class="product_img" href="([^"]+)">\s*<img[^>]*src="([^"]+)"[^>]*title="([^"]+)"[\s\S]*?class="new_price">[^0-9]*([\d,.]+)/g)]
    .map((m) => {
      const name = decode(m[3]).replace(/\uFFFD/g, '–');
      const t = new Set(words(name).filter((w) => !PACK_WORDS.has(w) && !/^\d+$/.test(w) || l.includes(w)));
      return { url: m[1], image: new URL(m[2], shop.base + '/').href, name, n: tileCount(name), price: +m[4].replace(/,/g, ''), t };
    })
    .filter((x) => x.price > 0 && b.every((w) => x.t.has(w)));
  if (!tiles.length) return [];
  for (const x of tiles) {
    x.hits = l.filter((w) => x.t.has(w)).length;
    x.extra = Math.max(0, x.t.size - b.length - x.hits);
  }
  const top = Math.max(...tiles.map((x) => x.hits * 2 - 0.2 * x.extra));
  const same = tiles.filter((x) => x.hits * 2 - 0.2 * x.extra === top);
  const single = same.find((x) => x.n === 1);
  const box = same.filter((x) => x.n > 1).sort((x, y) => y.n - x.n)[0];
  const main = single || box || same[0];
  const unit = single ? single.price : box ? box.price / box.n : 0;
  const eur = (v) => Math.round(v * shop.toEur * 100) / 100 || undefined;
  return [{
    score: top,
    sameModel: l.length === 0 || main.hits >= Math.ceil(l.length * 0.75),
    image: main.image,
    name: main.name,
    url: main.url,
    shop: shop.name,
    priceEur: eur(unit),
    priceBoxEur: box ? eur(box.price) : undefined,
  }];
}

async function searchShop(shop, brand, line, b, l) {
  if (shop.kind === 'sitemap') return searchSitemap(shop, b, l);
  if (shop.kind === 'tiles') return searchTiles(shop, brand, line, b, l);
  const has = (p) => { const t = new Set(words(p.name)); return b.every((w) => t.has(w)); };
  const ofBrand = (list) => list.filter((p) => p.images?.[0]?.src && has(p));
  const firstLine = fold(line).split(' ').filter((w) => !GENERIC.has(w.toLowerCase())).slice(0, 2).join(' ');
  // The search is literal ("joya de nicaragua", not "joya nicaragua"): send the real words.
  let list = ofBrand(await search(shop, `${fold(brand)} ${firstLine}`.trim()));
  if (!list.length && l.length) list = ofBrand(await search(shop, fold(brand)));
  return list.map((p) => {
    const t = new Set(words(decode(p.name).replace(/\([^)]*\)/g, ' ')));
    const hits = l.filter((w) => t.has(w)).length;
    let unit = money(p, p.prices?.price_range ? 'min_amount' : undefined);
    let max = p.prices?.price_range ? money(p, 'max_amount') : 0;
    if (shop.boxes) {
      const n = boxCount(p.name);
      max = unit;
      unit = n > 0 ? unit / n : 0;
    }
    return {
      // More line words first; then fewer extra words (« No. 2 » before « 90th Anniversary No. 2 »).
      score: hits * 2 - (MULTI.test(decode(p.name)) ? 1 : 0) - 0.2 * Math.max(0, t.size - b.length - hits),
      // Same model: (almost) every word of the line is in the shop's name (Torpedo ≠ Principe).
      sameModel: l.length === 0 || hits >= Math.ceil(l.length * 0.75),
      image: p.images[0].thumbnail || p.images[0].src,
      name: decode(p.name),
      url: p.permalink,
      shop: shop.name,
      // Single cigar price; a variable product's top price is its box.
      priceEur: Math.round(unit * shop.toEur * 100) / 100 || undefined,
      priceBoxEur: max > unit * 2 ? Math.round(max * shop.toEur * 100) / 100 : undefined,
    };
  });
}

/** Best shop match: { found, image, name, url, shop, priceEur, priceBoxEur, sameModel } or { found: false }. */
export async function shopPhoto(brand, line) {
  if (String(process.env.SHOP_SEARCH ?? '').toLowerCase() === 'off') return { found: false };
  const b = words(brand);
  const l = words(line).filter((w) => !b.includes(w));
  if (!b.length) return { found: false };
  const key = [...b, ...l].join(' ');
  if (cache.has(key)) return cache.get(key);
  const all = (await Promise.all(SHOPS.map((s) => searchShop(s, brand, line, b, l).catch(() => [])))).flat();
  const best = all.sort((x, y) => y.score - x.score)[0];
  const body = best ? { found: true, ...best, score: undefined } : { found: false };
  cache.set(key, body);
  return body;
}
