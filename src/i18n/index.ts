/**
 * i18n — French is the source language (and the dictionary key), English is translated.
 *
 * AUTOMATIC: every `Text` / `TextInput` (placeholder) / `Alert.alert` of the app goes through
 * src/i18n/auto-text.tsx (Metro redirects 'react-native' to src/lib/rn.ts), so screens are
 * written in plain French and render in English when settings.language = 'en'.
 * To translate a new string: add `'Texte français': 'English text'` to en-a.ts / en-b.ts
 * (placeholders: '{n} cigares': '{n} cigars' — see engine.ts).
 *
 * EXPLICIT (strings that never reach a <Text>: document.title, share text, native tab titles…):
 *   const t = useT();   t('Ma cave') → 'My humidor';  t('{n} cigares', { n: 24 }) → '24 cigars'
 *   tr('Ma cave')       (non-React code, current language)
 */
import { useCallback } from 'react';

import { useStore } from '@/store';

import { translateKey } from './engine';
import { getLang, setLang, useLang, type Lang } from './lang';

export { deviceLang, getLang, lazyDateFormat, dateFormat, numberFormat, localeOf, useLang, type Lang } from './lang';
export { translateText } from './engine';
export { useTranslated } from './auto-text';

// Mirror the stored choice into the language store (absent → device language).
setLang(useStore.getState().settings.language);
useStore.subscribe((s) => setLang(s.settings.language));

const fill = (s: string, vars?: Record<string, string | number>) => {
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

export function translate(lang: Lang, fr: string, vars?: Record<string, string | number>) {
  return lang === 'en' ? translateKey(fr, vars) : fill(fr, vars);
}

/** Current-language translation for non-React code. */
export const tr = (fr: string, vars?: Record<string, string | number>) => translate(getLang(), fr, vars);

export function useT() {
  const lang = useLang();
  return useCallback((fr: string, vars?: Record<string, string | number>) => translate(lang, fr, vars), [lang]);
}
