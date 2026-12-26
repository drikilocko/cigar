/**
 * Box barcode → product name + photo, from UPCitemdb (free trial: 100 lookups a day per server,
 * no key). The photos come from shops: shown as a suggestion, not stored in the repo.
 */
const cache = new Map();

export async function lookupUpc(raw) {
  const code = String(raw ?? '').replace(/\D/g, '');
  if (code.length < 8 || code.length > 14) return { status: 400, body: { error: 'bad_code' } };
  if (cache.has(code)) return { status: 200, body: cache.get(code) };
  let res;
  try {
    res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { status: 502, body: { error: 'offline' } };
  }
  if (res.status === 429) return { status: 429, body: { error: 'rate_limited' } };
  const j = await res.json().catch(() => null);
  const it = j?.items?.[0];
  const body = it
    ? {
        found: true,
        title: String(it.title ?? '').slice(0, 160),
        brand: String(it.brand ?? '').slice(0, 80),
        description: String(it.description ?? '').slice(0, 600),
        // Lowest price seen at shops (USD), usually for the pack or box.
        priceUsd: Number(it.lowest_recorded_price) > 0 ? Number(it.lowest_recorded_price) : 0,
        image: (it.images ?? []).find((u) => /^https:\/\//.test(u)) ?? (it.images ?? []).find((u) => /^http:\/\//.test(u))?.replace(/^http:/, 'https:') ?? '',
      }
    : { found: false };
  if (j?.code === 'OK' || j?.code === 'INVALID_UPC') cache.set(code, body);
  return { status: 200, body };
}
