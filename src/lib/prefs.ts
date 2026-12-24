/**
 * Device-local UI preferences and recents (recent searches, recently viewed cigars).
 * Kept apart from the app store on purpose: losing it costs nothing, it never syncs,
 * and it never bloats the collection data. AsyncStorage key: 'vitola-prefs-v1'.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { criteriaKey, isMeaningful, type Criteria } from '@/data/browse';
import { catalogById } from '@/data/catalog';
import type { CatalogCigar } from '@/types';

const MAX_SEARCHES = 5;
const MAX_CIGARS = 10;

interface PrefsState {
  /** Last search / filter sets, newest first (deduplicated by result identity). */
  recentSearches: Criteria[];
  /** Catalog ids of the last opened cigar pages, newest first. */
  recentCigars: string[];
  rememberSearch: (c: Criteria) => void;
  forgetSearch: (c: Criteria) => void;
  rememberCigar: (id: string) => void;
  forgetCigars: () => void;
}

const noStorage = { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      recentSearches: [],
      recentCigars: [],
      rememberSearch: (c) =>
        set((s) => {
          if (!isMeaningful(c)) return s;
          const k = criteriaKey(c);
          if (s.recentSearches[0] && criteriaKey(s.recentSearches[0]) === k) return s;
          const entry: Criteria = { ...c, q: c.q.trim() };
          return { recentSearches: [entry, ...s.recentSearches.filter((x) => criteriaKey(x) !== k)].slice(0, MAX_SEARCHES) };
        }),
      forgetSearch: (c) => set((s) => ({ recentSearches: s.recentSearches.filter((x) => criteriaKey(x) !== criteriaKey(c)) })),
      rememberCigar: (id) =>
        set((s) => (s.recentCigars[0] === id ? s : { recentCigars: [id, ...s.recentCigars.filter((x) => x !== id)].slice(0, MAX_CIGARS) })),
      forgetCigars: () => set({ recentCigars: [] }),
    }),
    {
      name: 'vitola-prefs-v1',
      version: 1,
      // Static web rendering has no window: no-op storage so the export never crashes.
      storage: createJSONStorage(() => (typeof window === 'undefined' ? noStorage : AsyncStorage)),
      partialize: ({ recentSearches, recentCigars }) => ({ recentSearches, recentCigars }),
    },
  ),
);

/** Imperative helpers (outside React: navigation helpers, event handlers). */
export const rememberCigar = (id: string) => usePrefs.getState().rememberCigar(id);
export const rememberSearch = (c: Criteria) => usePrefs.getState().rememberSearch(c);

/**
 * Recently viewed catalog cigars, newest first (unknown ids skipped).
 * `exclude` hides one id (e.g. the cigar currently on screen); `limit` caps the list.
 */
export function useRecentCigars({ exclude, limit = MAX_CIGARS }: { exclude?: string; limit?: number } = {}): CatalogCigar[] {
  const ids = usePrefs((s) => s.recentCigars);
  return useMemo(
    () =>
      ids
        .filter((id) => id !== exclude)
        .map((id) => catalogById(id))
        .filter((c): c is CatalogCigar => !!c)
        .slice(0, limit),
    [ids, exclude, limit],
  );
}
