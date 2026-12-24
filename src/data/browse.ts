/**
 * Pure browse model for "Découvrir": filter categories, sort orders, search and the
 * URL params used to deep-link into a pre-filtered catalogue from anywhere in the app.
 * No React, no store.
 */
import { CATALOG } from '@/data/catalog';
import type { IconName } from '@/components/ui';
import { STRENGTHS, type CatalogCigar } from '@/types';

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/* ---------------- Filters ---------------- */

export type FilterKey = 'strength' | 'country' | 'shade' | 'vitola' | 'flavor' | 'price';
export type Filters = Partial<Record<FilterKey, string>>;

export interface FilterDef {
  key: FilterKey;
  label: string;
  icon: IconName;
  options: { value: string; label: string }[];
  test: (c: CatalogCigar, value: string) => boolean;
}

const uniq = (xs: string[]) => Array.from(new Set(xs)).sort((a, b) => a.localeCompare(b, 'fr'));
const byFrequency = (xs: string[]) => {
  const n = new Map<string, number>();
  xs.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1));
  return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)! || a.localeCompare(b, 'fr'));
};
const opts = (xs: string[]) => xs.map((value) => ({ value, label: value }));

const PRICE: { value: string; label: string; test: (p: number) => boolean }[] = [
  { value: 'petit', label: 'Petit prix (< 10)', test: (p) => p < 10 },
  { value: 'moyen', label: 'Milieu de gamme (10–20)', test: (p) => p >= 10 && p <= 20 },
  { value: 'premium', label: 'Premium (> 20)', test: (p) => p > 20 },
];

/** Three easy strength levels instead of five (lazy-friendly). */
export const STRENGTH_GROUPS: { value: string; label: string; strengths: string[] }[] = [
  { value: 'doux', label: 'Doux', strengths: ['Légère', 'Légère-Moyenne'] },
  { value: 'moyen', label: 'Moyen', strengths: ['Moyenne'] },
  { value: 'corse', label: 'Corsé', strengths: ['Moyenne-Corsée', 'Corsée'] },
];
export const strengthGroup = (s: string) => STRENGTH_GROUPS.find((g) => g.strengths.includes(s))?.value ?? 'moyen';

const SHADE_ORDER = ['Claro', 'Colorado Claro', 'Colorado', 'Colorado Maduro', 'Maduro', 'Oscuro'];

export const FILTERS: FilterDef[] = [
  {
    key: 'strength',
    label: 'Force',
    icon: 'flame-outline',
    options: STRENGTH_GROUPS.map(({ value, label }) => ({ value, label })),
    test: (c, v) => STRENGTH_GROUPS.find((g) => g.value === v)?.strengths.includes(c.strength) ?? c.strength === v,
  },
  {
    key: 'flavor',
    label: 'Saveur',
    icon: 'color-palette-outline',
    options: opts(byFrequency(CATALOG.flatMap((c) => c.flavors))),
    test: (c, v) => (c.flavors as string[]).includes(v),
  },
  {
    key: 'country',
    label: 'Origine',
    icon: 'earth-outline',
    options: opts(byFrequency(CATALOG.map((c) => c.country))),
    test: (c, v) => c.country === v,
  },
  {
    key: 'shade',
    label: 'Cape',
    icon: 'leaf-outline',
    options: opts(SHADE_ORDER.filter((s) => CATALOG.some((c) => c.wrapperShade === s))),
    test: (c, v) => c.wrapperShade === v,
  },
  {
    key: 'vitola',
    label: 'Format',
    icon: 'resize-outline',
    options: opts(uniq(CATALOG.map((c) => c.vitola))),
    test: (c, v) => c.vitola === v,
  },
  {
    key: 'price',
    label: 'Prix',
    icon: 'pricetag-outline',
    options: PRICE.map(({ value, label }) => ({ value, label })),
    test: (c, v) => PRICE.find((p) => p.value === v)?.test(c.priceSingle) ?? true,
  },
];

export const filterDef = (k: FilterKey) => FILTERS.find((f) => f.key === k)!;
export const optionLabel = (k: FilterKey, v: string) => filterDef(k).options.find((o) => o.value === v)?.label ?? v;
/** Short label for a pill once a value is picked (drops the price hint in brackets). */
export const shortLabel = (k: FilterKey, v: string) => optionLabel(k, v).replace(/\s*\(.*\)$/, '');

/* ---------------- Sort ---------------- */

export type SortKey = 'rating' | 'popular' | 'price-asc' | 'price-desc' | 'mild' | 'strong';

const lv = (c: CatalogCigar) => STRENGTHS.indexOf(c.strength);

export const SORTS: { key: SortKey; label: string; cmp: (a: CatalogCigar, b: CatalogCigar) => number }[] = [
  { key: 'rating', label: 'Mieux notés', cmp: (a, b) => b.rating - a.rating },
  { key: 'popular', label: 'Plus populaires', cmp: (a, b) => b.ratingCount - a.ratingCount },
  { key: 'price-asc', label: 'Prix croissant', cmp: (a, b) => a.priceSingle - b.priceSingle },
  { key: 'price-desc', label: 'Prix décroissant', cmp: (a, b) => b.priceSingle - a.priceSingle },
  { key: 'mild', label: 'Plus doux', cmp: (a, b) => lv(a) - lv(b) },
  { key: 'strong', label: 'Plus corsés', cmp: (a, b) => lv(b) - lv(a) },
];
export const DEFAULT_SORT: SortKey = 'rating';
export const sortLabel = (k: SortKey) => SORTS.find((s) => s.key === k)!.label;

/* ---------------- Search ---------------- */

/** Pre-computed search haystack per cigar (computed once at module load). */
const INDEX = CATALOG.map((c) => ({
  c,
  hay: norm([c.brand, c.line, c.country, c.vitola, c.wrapper, c.wrapperShade, c.strength, ...c.flavors].join(' ')),
}));

export function search(query: string, filters: Filters, sort: SortKey, only?: Set<string> | null): CatalogCigar[] {
  const terms = norm(query.trim()).split(/\s+/).filter(Boolean);
  const active = FILTERS.filter((f) => filters[f.key]);
  const cmp = SORTS.find((s) => s.key === sort)!.cmp;
  return INDEX.filter(({ c, hay }) => (!only || only.has(c.id)) && active.every((f) => f.test(c, filters[f.key]!)) && terms.every((t) => hay.includes(t)))
    .map((x) => x.c)
    .sort((a, b) => cmp(a, b) || b.rating - a.rating);
}

/** How many results each option of `key` would give, other filters kept. */
export function facetCounts(key: FilterKey, query: string, filters: Filters, only?: Set<string> | null): Map<string, number> {
  const rest = { ...filters, [key]: undefined };
  const base = search(query, rest, DEFAULT_SORT, only);
  const def = filterDef(key);
  return new Map(def.options.map((o) => [o.value, base.filter((c) => def.test(c, o.value)).length]));
}

/** Ways out of an empty result: drop one criterion at a time, keep those that give results. */
export function relaxations(query: string, filters: Filters): { label: string; count: number; next: { query: string; filters: Filters } }[] {
  const out: { label: string; count: number; next: { query: string; filters: Filters } }[] = [];
  for (const f of FILTERS) {
    const v = filters[f.key];
    if (!v) continue;
    const nf = { ...filters, [f.key]: undefined };
    const n = search(query, nf, DEFAULT_SORT).length;
    if (n > 0) out.push({ label: `Sans « ${shortLabel(f.key, v)} »`, count: n, next: { query, filters: nf } });
  }
  if (query.trim()) {
    const n = Object.values(filters).some(Boolean) ? search('', filters, DEFAULT_SORT).length : 0;
    if (n > 0) out.push({ label: `Sans « ${query.trim()} »`, count: n, next: { query: '', filters } });
    // Typo-tolerant hint: keep only the words that match something on their own.
    const words = query.trim().split(/\s+/);
    if (words.length > 1) {
      const good = words.filter((w) => search(w, {}, DEFAULT_SORT).length > 0);
      if (good.length && good.length < words.length) {
        const q2 = good.join(' ');
        const n2 = search(q2, filters, DEFAULT_SORT).length;
        if (n2 > 0) out.push({ label: `« ${q2} »`, count: n2, next: { query: q2, filters } });
      }
    }
  }
  return out.slice(0, 4);
}

/** Quick ideas shown when nothing matches and nothing can be relaxed (only those that return cigars). */
export const POPULAR_SEARCHES = ['Nicaragua', 'Robusto', 'Maduro', 'Café', 'Crème', 'Honduras', 'Toro', 'Cacao']
  .filter((s) => search(s, {}, DEFAULT_SORT).length > 0)
  .slice(0, 6);

/* ---------------- Deep links ---------------- */

export type BrowseParams = Filters & { q?: string; sort?: SortKey; all?: '1' };

let nonce = 0;

/** Params for router.navigate({ pathname: '/cigares', params: { ...params, view: 'explore' } }) — opens Découvrir pre-filtered. */
export const browseParams = (p: BrowseParams) => {
  const out: Record<string, string> = {};
  Object.entries(p).forEach(([k, v]) => {
    if (v) out[k] = String(v);
  });
  // Changes on every call so tapping the same link twice re-applies it.
  out.n = String(++nonce);
  return out;
};

export const FILTER_KEYS = FILTERS.map((f) => f.key);
export const isSortKey = (s: unknown): s is SortKey => SORTS.some((x) => x.key === s);

/* ---------------- Criteria (URL, recents) ---------------- */

/** Everything that defines a Découvrir result list. */
export interface Criteria {
  q: string;
  filters: Filters;
  sort: SortKey;
  all: boolean;
  fav: boolean;
}

export const EMPTY_CRITERIA: Criteria = { q: '', filters: {}, sort: DEFAULT_SORT, all: false, fav: false };

/** URL params that carry criteria (plus `n`, the deep-link nonce). */
export const CRITERIA_KEYS = ['q', 'sort', 'all', 'fav', ...FILTER_KEYS] as const;
export type CriteriaParams = Partial<Record<(typeof CRITERIA_KEYS)[number] | 'n', string>>;

/** Parse URL params, ignoring unknown values (old links keep working: raw strengths map to groups). */
export function criteriaFromParams(p: CriteriaParams): Criteria {
  const filters: Filters = {};
  FILTER_KEYS.forEach((k) => {
    let v = p[k];
    if (k === 'strength' && v && !filterDef(k).options.some((o) => o.value === v)) v = strengthGroup(v);
    if (v && filterDef(k).options.some((o) => o.value === v)) filters[k] = v;
  });
  const sort = isSortKey(p.sort) ? p.sort : DEFAULT_SORT;
  return { q: p.q ?? '', filters, sort, all: p.all === '1' || isSortKey(p.sort), fav: p.fav === '1' };
}

/** Criteria → URL params; every key is present (undefined clears it with router.setParams). */
export function criteriaToParams(c: Criteria): Record<(typeof CRITERIA_KEYS)[number], string | undefined> {
  const out = {} as Record<(typeof CRITERIA_KEYS)[number], string | undefined>;
  CRITERIA_KEYS.forEach((k) => (out[k] = undefined));
  if (c.q.trim()) out.q = c.q.trim();
  if (c.sort !== DEFAULT_SORT) out.sort = c.sort;
  if (c.all && c.sort === DEFAULT_SORT) out.all = '1';
  if (c.fav) out.fav = '1';
  FILTER_KEYS.forEach((k) => c.filters[k] && (out[k] = c.filters[k]));
  return out;
}

/** Stable identity of a criteria set (same results ⇔ same key). */
export const criteriaKey = (c: Criteria) =>
  [c.q.trim().toLowerCase(), ...FILTER_KEYS.map((k) => c.filters[k] ?? ''), c.sort, c.all && c.sort === DEFAULT_SORT ? 1 : 0, c.fav ? 1 : 0].join('|');

export const isEmptyCriteria = (c: Criteria) => criteriaKey(c) === criteriaKey(EMPTY_CRITERIA);

/** Worth remembering as a "recent search": typed text or at least one filter / list. */
export const isMeaningful = (c: Criteria) => !!c.q.trim() || c.fav || FILTER_KEYS.some((k) => c.filters[k]);

/** Short human summary: « chocolat · Cuba · Doux ». */
export function criteriaLabel(c: Criteria) {
  const parts = [
    ...(c.q.trim() ? [c.q.trim()] : []),
    ...(c.fav ? ['Favoris'] : []),
    ...FILTERS.filter((f) => c.filters[f.key]).map((f) => shortLabel(f.key, c.filters[f.key]!)),
    ...(c.sort !== DEFAULT_SORT ? [sortLabel(c.sort)] : []),
  ];
  return parts.join(' · ') || 'Tout le catalogue';
}
