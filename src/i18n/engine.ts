/**
 * Translation engine (French → English). Pure TS: no React, no react-native, no store.
 *
 * Lookup order for a piece of UI text (cached, so each distinct string is resolved once):
 *  1. exact dictionary entry on the trimmed text (typographic apostrophes / non-breaking spaces
 *     normalised) — surrounding whitespace is kept;
 *  2. same, case-insensitive, the result taking the case shape of the source (« RETOUR » → « BACK »);
 *  3. PATTERN entries — dictionary keys with placeholders:
 *       '{n} cigares'          → '{n} cigars'      {n} (or any name starting with n: {n2}, {count}…
 *                                                   see NUM_VARS) matches a number, French
 *                                                   formatting included (1 234,50) → written 1,234.50
 *       'Ajouté à {x}'         → 'Added to {x}'    any other name matches any text (translated too)
 *     Plural helpers in the English value: '{n|s}' → '' when n = 1, else 's';
 *     '{n|child|children}' → singular | plural.
 *  4. French dates (« 12 déc. 2026 », « lundi 3 mars », « décembre 2026 ») → English;
 *  5. punctuation / symbols around the text (« Supprimer ? », « ← RETOUR », « Note : »);
 *  6. compound strings split on separators (« · », « — », « | », new lines, « : ») and translated
 *     part by part.
 * Anything not found is returned unchanged (French), never broken.
 */
import { en } from './en';

type Pattern = { re: RegExp; vars: string[]; out: string; weight: number };

const NUM = String.raw`[-+−]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d+)?`;
/** Placeholder names that match a number. */
const isNumVar = (v: string) => /^(n|count|num|qty|nb|total|age|days|months|years|h|m|min|pct|price)\d*$/i.test(v);

const norm = (s: string) => s.replace(/[’‘]/g, "'").replace(/[\u00a0\u202f]/g, ' ');
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let exact: Map<string, string> | null = null;
let lower: Map<string, string> = new Map();
let patterns: Pattern[] = [];

function build() {
  exact = new Map();
  lower = new Map();
  patterns = [];
  for (const [k0, v] of Object.entries(en)) {
    const k = norm(k0.trim());
    if (!k || !v) continue;
    if (/\{\w+\}/.test(k)) {
      const vars: string[] = [];
      const parts = k.split(/(\{\w+\})/);
      let lit = 0;
      const src = parts
        .map((p) => {
          const m = /^\{(\w+)\}$/.exec(p);
          if (!m) {
            lit += p.length;
            return escapeRe(p).replace(/ /g, '[ \\u00a0\\u202f]');
          }
          vars.push(m[1]);
          return isNumVar(m[1]) ? `(${NUM})` : '(.+?)';
        })
        .join('');
      patterns.push({ re: new RegExp(`^${src}$`, 'i'), vars, out: v, weight: lit });
    } else {
      exact.set(k, v);
      const lk = k.toLowerCase();
      if (!lower.has(lk)) lower.set(lk, v);
    }
  }
  patterns.sort((a, b) => b.weight - a.weight);
}

/** Rebuild after a dictionary change (dev / tests). */
export function resetTranslations() {
  exact = null;
  cache.clear();
}

const hasLetters = (s: string) => /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(s);
const isUpper = (s: string) => hasLetters(s) && s === s.toUpperCase() && s !== s.toLowerCase();

function applyCase(src: string, out: string) {
  if (isUpper(src) && src.replace(/[^A-Za-zÀ-ÿ]/g, '').length > 1) return out.toUpperCase();
  const s0 = src.trim()[0];
  const o0 = out[0];
  if (s0 && o0 && s0 !== s0.toLowerCase() && o0 === o0.toLowerCase()) return o0.toUpperCase() + out.slice(1);
  return out;
}

/** French number text → English (« 1 234,5 » → « 1,234.5 »). */
function enNumber(s: string) {
  const t = s.replace(/[ \u00a0\u202f]/g, '').replace('−', '-');
  if (!/[.,]/.test(t)) {
    const n = Number(t);
    // Grouped in French (« 1 234 ») → grouped in English; « 2025 » (a year) stays as is.
    return Number.isFinite(n) && t !== s ? n.toLocaleString('en-US') : t;
  }
  // French decimal comma (« 4,5 »); a dot is already a decimal point.
  const d = t.replace(',', '.');
  const n = Number(d);
  if (!Number.isFinite(n)) return s;
  const dec = d.split('.')[1]?.length ?? 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function fill(out: string, values: Record<string, string>, nums: Record<string, number>) {
  return out.replace(/\{(\w+)(?:\|([^}|]*)(?:\|([^}]*))?)?\}/g, (all, name: string, a?: string, b?: string) => {
    if (!(name in values)) return all;
    if (a === undefined) return values[name];
    const one = nums[name] === 1 || nums[name] === -1;
    if (b === undefined) return one ? '' : a;
    return one ? a : b;
  });
}

// ─── French dates ────────────────────────────────────────────────────────────
const MONTHS: [RegExp, string, string][] = [
  [/^janv(?:ier|\.)?$/i, 'January', 'Jan'],
  [/^f[ée]vr(?:ier|\.)?$/i, 'February', 'Feb'],
  [/^mars$/i, 'March', 'Mar'],
  [/^avr(?:il|\.)?$/i, 'April', 'Apr'],
  [/^mai$/i, 'May', 'May'],
  [/^juin$/i, 'June', 'Jun'],
  [/^juil(?:let|\.)?$/i, 'July', 'Jul'],
  [/^ao[uû]t$/i, 'August', 'Aug'],
  [/^sept(?:embre|\.)?$/i, 'September', 'Sep'],
  [/^oct(?:obre|\.)?$/i, 'October', 'Oct'],
  [/^nov(?:embre|\.)?$/i, 'November', 'Nov'],
  [/^d[ée]c(?:embre|\.)?$/i, 'December', 'Dec'],
];
const DAYS: [RegExp, string, string][] = [
  [/^lun(?:di|\.)?$/i, 'Monday', 'Mon'],
  [/^mar(?:di|\.)?$/i, 'Tuesday', 'Tue'],
  [/^mer(?:credi|\.)?$/i, 'Wednesday', 'Wed'],
  [/^jeu(?:di|\.)?$/i, 'Thursday', 'Thu'],
  [/^ven(?:dredi|\.)?$/i, 'Friday', 'Fri'],
  [/^sam(?:edi|\.)?$/i, 'Saturday', 'Sat'],
  [/^dim(?:anche|\.)?$/i, 'Sunday', 'Sun'],
];
const W = '[A-Za-zÀ-ÿ]+\\.?';
const DATE_RE = new RegExp(`^(?:(${W})\\s+)?(1er|\\d{1,2})\\s+(${W})(?:\\s+(\\d{4}))?$`);
const MONTH_YEAR_RE = new RegExp(`^(${W})\\s+(\\d{4})$`);
const word = (tbl: [RegExp, string, string][], w: string) => {
  const hit = tbl.find(([re]) => re.test(w));
  if (!hit) return null;
  return /\.$/.test(w) || w.length <= 3 || isUpper(w) ? hit[2] : hit[1];
};
function frDate(s: string): string | null {
  let m = DATE_RE.exec(s);
  if (m) {
    const month = word(MONTHS, m[3]);
    if (!month) return null;
    const day = m[1] ? word(DAYS, m[1]) : null;
    if (m[1] && !day) return null;
    const d = m[2] === '1er' ? '1' : m[2];
    const out = `${day ? `${day}, ` : ''}${month} ${d}${m[4] ? `, ${m[4]}` : ''}`;
    return isUpper(s) ? out.toUpperCase() : out;
  }
  m = MONTH_YEAR_RE.exec(s);
  if (m) {
    const month = word(MONTHS, m[1]);
    return month ? `${month} ${m[2]}` : null;
  }
  const solo = word(MONTHS, s) ?? (s.length > 3 ? word(DAYS, s) : null);
  if (solo && s.length >= 3) return isUpper(s) ? solo.toUpperCase() : solo;
  return null;
}

// ─── core lookup ─────────────────────────────────────────────────────────────
const LEAD = /^([^A-Za-z0-9À-ÖØ-öø-ÿ{]+)([\s\S]*)$/;
const TRAIL = /^([\s\S]*?)([\s\u00a0\u202f]*[^A-Za-z0-9À-ÖØ-öø-ÿ)}\]%€$£]+)$/;
const SPLIT = /(\s+[·•—–|/]\s+|\s*\n\s*|\s+:\s+|:\s+|\s+-\s+|,\s+|\s+\+\s+)/;

function lookup(core: string, depth: number): string | null {
  if (!exact) build();
  const k = norm(core);
  const hit = exact!.get(k);
  if (hit !== undefined) return hit;
  const lk = k.toLowerCase();
  const ci = lower.get(lk);
  if (ci !== undefined) return applyCase(k, ci);

  for (const p of patterns) {
    const m = p.re.exec(k);
    if (!m) continue;
    const values: Record<string, string> = {};
    const nums: Record<string, number> = {};
    p.vars.forEach((v, i) => {
      const raw = m[i + 1];
      if (isNumVar(v)) {
        values[v] = enNumber(raw);
        nums[v] = Number(raw.replace(/[ \u00a0\u202f]/g, '').replace(',', '.').replace('−', '-'));
      } else values[v] = depth < 4 ? (lookup(raw, depth + 1) ?? raw) : raw;
    });
    return applyCase(k, fill(p.out, values, nums));
  }

  const date = frDate(k);
  if (date) return date;
  if (depth >= 4) return null;

  // « ← RETOUR », « • Robusto », « (3) »…
  const lead = LEAD.exec(k);
  if (lead && lead[2] && hasLetters(lead[2])) {
    const r = lookup(lead[2], depth + 1);
    if (r !== null) return lead[1] + r;
  }
  // « Supprimer ? », « Note : », « Bravo ! » → English punctuation sticks to the word.
  const trail = TRAIL.exec(k);
  if (trail && trail[1] && hasLetters(trail[1])) {
    const r = lookup(trail[1], depth + 1);
    if (r !== null) {
      const p = trail[2];
      return r + (/^\s+[?!:;»]/.test(p) ? p.trimStart() : p);
    }
  }
  // « Robusto · 3 cigares », « Ma cave — Valeur »
  if (SPLIT.test(k)) {
    const parts = k.split(SPLIT);
    if (parts.length > 1) {
      let changed = false;
      const out = parts.map((part, i) => {
        if (i % 2 === 1) {
          // French « : » with a space before → English « : ».
          return /^\s+:\s+$/.test(part) ? ': ' : part;
        }
        if (!part || !hasLetters(part)) return part;
        const r = lookup(part, depth + 1);
        if (r !== null && r !== part) changed = true;
        return r ?? part;
      });
      if (changed) return out.join('');
    }
  }
  return null;
}

const cache = new Map<string, string>();

/** French UI text → English (unchanged when unknown). Whitespace around the text is kept. */
export function translateText(s: string): string {
  if (!s) return s;
  const c = cache.get(s);
  if (c !== undefined) return c;
  let out = s;
  if (hasLetters(s) && s.length < 600) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
    const r = lookup(m[2], 0);
    if (r !== null) out = m[1] + r + m[3];
    // French quotes → English ones.
    if (out.includes('«')) out = out.replace(/«[\s\u00a0\u202f]*/g, '“').replace(/[\s\u00a0\u202f]*»/g, '”');
  }
  if (cache.size > 8000) cache.clear();
  cache.set(s, out);
  return out;
}

/** English for a key, with explicit variables: translateKey('{n} cigares', { n: 3 }) → '3 cigars'. */
export function translateKey(fr: string, vars?: Record<string, string | number>) {
  if (!exact) build();
  let s = en[fr] ?? exact!.get(norm(fr.trim())) ?? translateText(fr);
  if (vars) {
    const values: Record<string, string> = {};
    const nums: Record<string, number> = {};
    for (const [n, v] of Object.entries(vars)) {
      values[n] = String(v);
      if (typeof v === 'number') nums[n] = v;
    }
    s = fill(s, values, nums);
  }
  return s;
}
