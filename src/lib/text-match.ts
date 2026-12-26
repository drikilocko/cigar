import { CATALOG } from '@/data/catalog';
import type { CatalogCigar } from '@/types';

import { readText } from './ocr';
import type { ScanResult } from './scan';

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/n[°º]/g, 'no ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Words too common to identify a line on their own. */
const GENERIC = new Set(['de', 'la', 'el', 'y', 'the', 'no', 'and', 'del', 'los', 'las']);
const tokens = (s: string) => norm(s).split(' ').filter((t) => t && !GENERIC.has(t));

/**
 * Find the catalogue cigar whose brand and line are printed in the text read from the photo.
 * Returns undefined unless the brand and most of the line are there.
 */
export function matchText(lines: string[]): { cigar: CatalogCigar; score: number } | undefined {
  const words = new Set(tokens(lines.join(' ')));
  if (words.size === 0) return undefined;
  let best: { cigar: CatalogCigar; score: number; hits: number } | undefined;
  for (const c of CATALOG) {
    const brand = tokens(c.brand);
    if (brand.length === 0 || !brand.every((t) => words.has(t))) continue;
    const line = tokens(c.line);
    if (line.length === 0) continue;
    const hits = line.filter((t) => words.has(t)).length;
    const score = hits / line.length;
    if (score < 0.6) continue;
    if (!best || score > best.score || (score === best.score && hits > best.hits)) best = { cigar: c, score, hits };
  }
  return best && { cigar: best.cigar, score: best.score };
}

export function toResult(c: CatalogCigar, score: number): ScanResult {
  return {
    identified: true,
    confidence: Math.round(60 + 35 * score), // 0-100, like the AI scan
    catalogId: c.id,
    brand: c.brand,
    line: c.line,
    vitola: c.vitola,
    lengthIn: c.lengthIn,
    ringGauge: c.ringGauge,
    country: c.country,
    wrapper: c.wrapper,
    wrapperShade: c.wrapperShade,
    binder: c.binder,
    filler: c.filler,
    strength: c.strength,
    flavors: c.flavors,
    pairings: c.pairings ?? [],
    priceEstimate: c.priceSingle,
    priceBox: c.priceBox ?? 0,
    boxCount: c.boxCount ?? 0,
    description: c.description,
    tips: '',
  };
}

/** Read the band or box on the device and identify it from the catalogue, without AI. */
export async function scanByText(uri: string, extra: string[] = [], timeoutMs = 8000): Promise<ScanResult | undefined> {
  const lines = await Promise.race([readText(uri), new Promise<string[]>((r) => setTimeout(() => r([]), timeoutMs))]);
  // `extra`: e.g. the text of a QR code (often a URL with the brand / line in it).
  const m = matchText([...extra, ...lines]);
  return m && toResult(m.cigar, m.score);
}

/** A product known only by its name (e.g. from a box barcode): the rest is left to fill in. */
export function resultFromName(brand: string, title: string): ScanResult {
  const line = brand && title.toLowerCase().startsWith(brand.toLowerCase()) ? title.slice(brand.length).trim() : title;
  return {
    identified: true, confidence: 70, catalogId: '', brand, line, vitola: 'Autre', lengthIn: 0, ringGauge: 0,
    country: '', wrapper: '', wrapperShade: 'Colorado', binder: '', filler: '', strength: 'Moyenne',
    flavors: [], pairings: [], priceEstimate: 0, priceBox: 0, boxCount: 0, description: '', tips: '',
  };
}

/** The catalogue brand named in a text (longest name wins), e.g. a brand site's title. */
export function findBrand(lines: string[]): string | undefined {
  const words = new Set(tokens(lines.join(' ')));
  let best: string | undefined;
  for (const c of CATALOG) {
    const t = tokens(c.brand);
    if (t.length && t.every((w) => words.has(w)) && (!best || c.brand.length > best.length)) best = c.brand;
  }
  return best;
}
