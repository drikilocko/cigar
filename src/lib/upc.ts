import { scanApiBase } from './scan';

export { productToResult } from './product-sheet';

export type UpcProduct = { title: string; brand: string; image: string; description: string; priceUsd: number };

/** Box barcode → product name and shop photo (UPCitemdb through our server). Undefined if unknown. */
export async function lookupProduct(code: string, signal?: AbortSignal): Promise<UpcProduct | undefined> {
  if (!/^\d{8,14}$/.test(code)) return undefined;
  try {
    const res = await fetch(`${scanApiBase()}/api/upc?code=${code}`, { signal });
    const j = (await res.json()) as { found?: boolean } & Partial<UpcProduct>;
    return j.found && j.title
      ? { title: j.title, brand: j.brand ?? '', image: j.image ?? '', description: j.description ?? '', priceUsd: j.priceUsd ?? 0 }
      : undefined;
  } catch {
    return undefined;
  }
}

export type LinkPreview = { title: string; heading: string; site: string; description: string; image: string; url: string };

/** QR code link → the page's title, heading and photo (fetched by our server). Undefined if unreadable. */
export async function previewLink(url: string, signal?: AbortSignal): Promise<LinkPreview | undefined> {
  if (!/^https?:\/\//i.test(url)) return undefined;
  try {
    const res = await fetch(`${scanApiBase()}/api/link?url=${encodeURIComponent(url)}`, { signal });
    const j = (await res.json()) as { found?: boolean } & Partial<LinkPreview>;
    if (!j.found) return undefined;
    return { title: j.title ?? '', heading: j.heading ?? '', site: j.site ?? '', description: j.description ?? '', image: j.image ?? '', url: j.url ?? url };
  } catch {
    return undefined;
  }
}

export type FoundPhoto = { image: string; credit: string; source: string; sameModel?: boolean; priceEur?: number; priceBoxEur?: number; shop?: string; shopName?: string };

/** Openly licensed photo of a cigar by name (Openverse / Flickr via our server), within ~4.5 s. */
export async function findPhoto(brand: string, line: string, signal?: AbortSignal): Promise<FoundPhoto | undefined> {
  if (!brand.trim()) return undefined;
  const t = new AbortController();
  const timer = setTimeout(() => t.abort(), 9000);
  signal?.addEventListener('abort', () => t.abort());
  try {
    const res = await fetch(`${scanApiBase()}/api/photo?${new URLSearchParams({ brand, line, v: '4' })}`, { signal: t.signal });
    const j = (await res.json()) as { found?: boolean } & Partial<FoundPhoto>;
    return j.found && j.image ? { image: j.image, credit: j.credit ?? '', source: j.source ?? '', sameModel: j.sameModel !== false, priceEur: j.priceEur, priceBoxEur: j.priceBoxEur, shop: j.shop, shopName: j.shopName } : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** Cigarettes, rolling tobacco, vapes…: a barcode we must not show as a cigar. */
export function isNotCigar(title: string): boolean {
  const t = title.toLowerCase();
  if (/\bcigar(?:s|e|es|illos?|illo)?\b/.test(t)) return false;
  return /cigarett|\btabac\b|rolling tobacco|\bvape|e-?liquid|snus|nicotine pouch|\bhookah|shisha/.test(t);
}
