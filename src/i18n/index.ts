import { useCallback } from 'react';

import { useStore } from '@/store';

import { en } from './en';

export type Lang = 'fr' | 'en';

/**
 * Translation: the French text IS the key (the app is written in French), English comes
 * from `en.ts`. A missing English entry falls back to French, so screens can be translated
 * one by one without breaking anything.
 *
 *   const t = useT();
 *   t('Ma cave')                          → 'My humidor'
 *   t('{n} cigares', { n: 24 })           → '24 cigars'
 */
export function translate(lang: Lang, fr: string, vars?: Record<string, string | number>) {
  let s = lang === 'en' ? (en[fr] ?? fr) : fr;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useLang(): Lang {
  return useStore((s) => s.settings.language) ?? 'fr';
}

export function useT() {
  const lang = useLang();
  return useCallback((fr: string, vars?: Record<string, string | number>) => translate(lang, fr, vars), [lang]);
}

/** Locale for Intl (dates, numbers). */
export const localeOf = (lang: Lang) => (lang === 'en' ? 'en-US' : 'fr-FR');
