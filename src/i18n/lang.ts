/**
 * Current UI language — a tiny external store, independent of the app store and of
 * react-native (it is imported by src/i18n/auto-text.tsx, which every `Text` of the app goes
 * through: no import cycle with src/lib/rn.ts, and components re-render ONLY when the
 * language itself changes).
 *
 * The app store (settings.language) is the source of truth; src/i18n/index.ts mirrors it here.
 * While no language has been chosen, the device language is used (French unless the device
 * is set to English).
 */
import { useSyncExternalStore } from 'react';

export type Lang = 'fr' | 'en';

type Nav = { language?: string; languages?: readonly string[]; webdriver?: boolean };
const nav = (): Nav | undefined => (globalThis as { navigator?: Nav }).navigator;

/**
 * Automated browser (Puppeteer / WebDriver): the app stays in its source language (French)
 * until a language is explicitly chosen, and the first-launch language step is skipped, so
 * e2e scripts written against the French UI keep working whatever the machine's locale.
 */
export const isAutomated = () => nav()?.webdriver === true;

/** Device language: navigator.language (web) / Intl (Hermes, native). */
export function deviceLang(): Lang {
  if (isAutomated()) return 'fr';
  let tag = '';
  try {
    tag = nav()?.languages?.[0] ?? nav()?.language ?? '';
    if (!tag) tag = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
  } catch {}
  return /^en\b/i.test(tag) ? 'en' : 'fr';
}

let current: Lang = deviceLang();
const listeners = new Set<() => void>();

export const getLang = (): Lang => current;

export function setLang(lang: Lang | undefined) {
  const next = lang ?? deviceLang();
  if (next === current) return;
  current = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Current language; re-renders the component when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

/** Locale for Intl (dates, numbers). */
export const localeOf = (lang: Lang = current) => (lang === 'en' ? 'en-US' : 'fr-FR');

const dtfCache = new Map<string, Intl.DateTimeFormat>();
const nfCache = new Map<string, Intl.NumberFormat>();

/** Cached Intl.DateTimeFormat for the CURRENT language. */
export function dateFormat(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = current + JSON.stringify(opts);
  let f = dtfCache.get(key);
  if (!f) dtfCache.set(key, (f = new Intl.DateTimeFormat(localeOf(), opts)));
  return f;
}
/** Cached Intl.NumberFormat for the CURRENT language. */
export function numberFormat(opts?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = current + JSON.stringify(opts ?? {});
  let f = nfCache.get(key);
  if (!f) nfCache.set(key, (f = new Intl.NumberFormat(localeOf(), opts)));
  return f;
}

/**
 * Drop-in for a module-level `new Intl.DateTimeFormat('fr-FR', opts)`: same `.format` /
 * `.formatToParts`, but always in the current language.
 */
export function lazyDateFormat(opts: Intl.DateTimeFormatOptions) {
  return {
    format: (d?: Date | number) => dateFormat(opts).format(d),
    formatToParts: (d?: Date | number) => dateFormat(opts).formatToParts(d),
  };
}
