/**
 * Pure recommendation engine shared by /finder and /tonight.
 * No React, no store access: callers build candidates and pass preferences.
 */
import { catalogById, CATALOG } from '@/data/catalog';
import { vitolaInfo } from '@/data/guides';
import { daysResting, stockOf } from '@/store';
import type { CatalogCigar, CollectionItem, Flavor, Strength, Vitola, WrapperShade } from '@/types';
import { STRENGTHS } from '@/types';

export type Duration = 'short' | 'medium' | 'long';

export const DURATION_LABELS: Record<Duration, string> = {
  short: 'Court',
  medium: 'Moyen',
  long: 'Long',
};

export interface Candidate {
  key: string;
  kind: 'catalog' | 'item';
  /** catalog id or collection item id, depending on kind */
  id: string;
  brand: string;
  line: string;
  vitola: Vitola;
  strength: Strength;
  wrapperShade: WrapperShade;
  flavors: Flavor[];
  minutes: number;
  rating?: number;
  restingDays?: number;
  stock?: number;
}

export interface Prefs {
  strengths?: Strength[];
  flavors?: Flavor[];
  durations?: Duration[];
  /** Hard-ish cap: cigars longer than this are penalised. */
  maxMinutes?: number;
  /** Bonus for cigars that have rested longest (cave mode). */
  preferResting?: boolean;
}

export interface Scored {
  c: Candidate;
  score: number; // 0..1
  match: number; // 0..100
  reasons: string[];
}

/* ---------------- Helpers ---------------- */

export function estimateMinutes(vitola: Vitola, lengthIn?: number, ring?: number): number {
  const ref = vitolaInfo(vitola);
  if (!ref) return 55;
  if (!lengthIn) return ref.minutes;
  // Scale the reference time by actual length (and slightly by ring gauge).
  const lenFactor = (lengthIn * 25.4) / ref.lengthMm;
  const ringFactor = ring ? 1 + (ring - ref.ring) / 150 : 1;
  return Math.max(20, Math.round((ref.minutes * lenFactor * ringFactor) / 5) * 5);
}

/** Typical smoking time of a cigar: its catalog size when known, else its vitola. Undefined for an unknown format. */
export function typicalMinutes(catalogId?: string, vitola?: string): number | undefined {
  const c = catalogById(catalogId);
  if (c) return estimateMinutes(c.vitola, c.lengthIn, c.ringGauge);
  const v = vitola as Vitola | undefined;
  return v && vitolaInfo(v) ? estimateMinutes(v) : undefined;
}

export function durationOf(minutes: number): Duration {
  if (minutes < 45) return 'short';
  if (minutes <= 75) return 'medium';
  return 'long';
}

export const minutesLabel = (m: number) => (m >= 60 ? `~${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `~${m} min`);

export function fromCatalog(c: CatalogCigar): Candidate {
  return {
    key: `c:${c.id}`,
    kind: 'catalog',
    id: c.id,
    brand: c.brand,
    line: c.line,
    vitola: c.vitola,
    strength: c.strength,
    wrapperShade: c.wrapperShade,
    flavors: c.flavors,
    minutes: estimateMinutes(c.vitola, c.lengthIn, c.ringGauge),
    rating: c.rating,
  };
}

export function fromItem(i: CollectionItem, now = Date.now()): Candidate {
  const cat = catalogById(i.catalogId);
  return {
    key: `i:${i.id}`,
    kind: 'item',
    id: i.id,
    brand: i.brand,
    line: i.line,
    vitola: i.vitola,
    strength: i.strength,
    wrapperShade: i.wrapperShade,
    flavors: cat?.flavors ?? [],
    minutes: cat ? estimateMinutes(cat.vitola, cat.lengthIn, cat.ringGauge) : estimateMinutes(i.vitola),
    rating: cat?.rating,
    restingDays: daysResting(i, now),
    stock: stockOf(i),
  };
}

/** Catalog cigars the user does not own yet. */
export function catalogCandidates(ownedCatalogIds: Set<string>): Candidate[] {
  return CATALOG.filter((c) => !ownedCatalogIds.has(c.id)).map(fromCatalog);
}

/** Collection items currently in stock. */
export function caveCandidates(items: CollectionItem[]): Candidate[] {
  const now = Date.now();
  return items.filter((i) => stockOf(i) > 0).map((i) => fromItem(i, now));
}

const level = (s: Strength) => STRENGTHS.indexOf(s);

/* ---------------- Scoring ---------------- */

const W_STRENGTH = 0.35;
const W_FLAVOR = 0.4;
const W_DURATION = 0.25;

export function scoreCandidate(c: Candidate, p: Prefs): Scored {
  let total = 0;
  let weight = 0;
  const reasons: string[] = [];

  if (p.strengths?.length) {
    weight += W_STRENGTH;
    const lv = level(c.strength);
    const dist = Math.min(...p.strengths.map((s) => Math.abs(level(s) - lv)));
    const s = dist === 0 ? 1 : dist === 1 ? 0.5 : 0;
    total += s * W_STRENGTH;
    if (s === 1) reasons.push(c.strength);
  }

  if (p.flavors?.length) {
    weight += W_FLAVOR;
    const shared = c.flavors.filter((f) => p.flavors!.includes(f));
    // Reaching 2 shared flavors (or all requested) counts as a full match.
    const target = Math.min(2, p.flavors.length);
    total += Math.min(1, shared.length / target) * W_FLAVOR;
    reasons.push(...shared.slice(0, 3));
  }

  if (p.durations?.length) {
    weight += W_DURATION;
    const d = durationOf(c.minutes);
    const order: Duration[] = ['short', 'medium', 'long'];
    const dist = Math.min(...p.durations.map((x) => Math.abs(order.indexOf(x) - order.indexOf(d))));
    const s = dist === 0 ? 1 : dist === 1 ? 0.4 : 0;
    total += s * W_DURATION;
    if (s === 1) reasons.push(minutesLabel(c.minutes));
  }

  if (p.maxMinutes) {
    weight += W_DURATION;
    const over = c.minutes - p.maxMinutes;
    const s = over <= 0 ? 1 : over <= 15 ? 0.5 : 0;
    total += s * W_DURATION;
    if (s === 1) reasons.push(minutesLabel(c.minutes));
  }

  // Base: if no criteria, rely on quality signals only.
  let score = weight > 0 ? total / weight : 0.7;

  // Small tie-breakers (max +0.08) so equal matches are ordered sensibly.
  if (c.rating) score += ((c.rating - 4) / 1) * 0.04;
  if (p.preferResting && c.restingDays != null) {
    score += Math.min(1, c.restingDays / 180) * 0.06;
    if (c.restingDays >= 30) reasons.push(`${c.restingDays} j de repos`);
  }

  score = Math.max(0, Math.min(1, score));
  return { c, score, match: Math.round(score * 100), reasons: Array.from(new Set(reasons)).slice(0, 4) };
}

export function recommend(cands: Candidate[], p: Prefs, limit = 10): Scored[] {
  return cands
    .map((c) => scoreCandidate(c, p))
    .sort((a, b) => b.score - a.score || (b.c.rating ?? 0) - (a.c.rating ?? 0))
    .slice(0, limit);
}
