import { Ionicons } from '@expo/vector-icons';
import { ScanShortcut } from '@/components/scan/scan-shortcut';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { memo, type ReactNode, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconGlyph } from '@/components/icons';
import { Button, Card, Chip, Glass, IconButton, PageTitle, Screen, StickyBar, T, TopBar, tap, type IconName } from '@/components/ui';
import {
  CRITERIA_KEYS,
  DEFAULT_SORT,
  EMPTY_CRITERIA,
  FILTERS,
  POPULAR_SEARCHES,
  criteriaFromParams,
  criteriaKey,
  criteriaLabel,
  criteriaToParams,
  isEmptyCriteria,
  isMeaningful,
  relaxations,
  search,
  shortLabel,
  sortLabel,
  type Criteria,
  type CriteriaParams,
  type FilterKey,
  type SortKey,
} from '@/data/browse';
import { CATALOG, catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import { GUIDES } from '@/data/guides';
import { useIsDesktop } from '@/lib/layout';
import { rememberSearch, usePrefs, useRecentCigars } from '@/lib/prefs';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing, TAB_BAR_CLEARANCE } from '@/theme';
import type { CatalogCigar, Settings } from '@/types';

import { CompareBar, CompareScope, useCompare } from './compare';
import { FilterSheet } from './filter-sheet';
import { useGridWidth } from '@/components/cellar/cigar-list';

import { CatalogCard, ConsumeHost, Rail, backOr, openCigar, useGutter } from './index';
import { CaveMatches, GroupHead, setCigaresQuery, useCigaresQuery } from '@/components/cigares/shared';

const TOP_RATED = [...CATALOG].sort((a, b) => b.rating - a.rating).slice(0, 6);
const BEGINNER = CATALOG.filter((c) => c.strength === 'Légère' || c.strength === 'Légère-Moyenne').sort((a, b) => b.rating - a.rating).slice(0, 6);
const STRONG = CATALOG.filter((c) => c.strength === 'Corsée' || c.strength === 'Moyenne-Corsée').sort((a, b) => b.rating - a.rating).slice(0, 6);

/** One-tap categories in the pinned bar. Each maps onto the same filter model as the sheet. */
/** `more`: only shown once active (picked from the filter sheet); the bar stays calm on first view. */
type Quick = { key: string; label: string; icon: IconGlyph; filter?: [FilterKey, string]; sort?: SortKey; fav?: boolean; more?: boolean };
const QUICK: Quick[] = ([
  { key: 'fav', label: 'Favoris', icon: 'heart', fav: true },
  { key: 'doux', label: 'Doux', icon: 'drop', filter: ['strength', 'doux'] },
  { key: 'corse', label: 'Corsé', icon: 'flame', filter: ['strength', 'corse'] },
  { key: 'nica', label: 'Nicaragua', icon: 'pin', filter: ['country', 'Nicaragua'] },
  { key: 'pop', label: 'Populaires', icon: 'star', sort: 'popular' },
  { key: 'moyen', label: 'Moyen', icon: 'flame', filter: ['strength', 'moyen'], more: true },
  { key: 'cheap', label: 'Pas chers', icon: 'sparkle', filter: ['price', 'petit'], more: true },
  { key: 'rd', label: 'Rép. dominicaine', icon: 'pin', filter: ['country', 'République dominicaine'], more: true },
  { key: 'long', label: 'Longue soirée', icon: 'clock', filter: ['vitola', 'Gordo'], more: true },
  // Catalogue changes must never leave a one-tap chip on an empty list.
] as Quick[]).filter((x) => !x.filter || search('', { [x.filter[0]]: x.filter[1] }, DEFAULT_SORT).length > 0);

/** URL → state is debounced so typing never fights the address bar. */
const URL_DELAY = 350;
/** A search counts as "recent" once it has stayed put this long (or when you open a result). */
const REMEMBER_DELAY = 1500;

/** True once the first frame is on screen and the JS thread is idle: below-the-fold content. */
function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (idle) return;
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(() => setIdle(true), { timeout: 350 });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(() => setIdle(true), 120);
    return () => clearTimeout(t);
  }, [idle]);
  return idle;
}

/**
 * Catalogue browser shared by the Découvrir tab (`tab`: home rails when idle) and the pushed
 * /browse page (`results`: always a result list, opened from a cigar page, a guide, a tool…).
 * Criteria live in the URL (reload / share keeps them) and in « Récemment ».
 */
export function DiscoverView({
  mode,
  head,
  onSeeCave,
}: {
  mode: 'tab' | 'results';
  /** Tab mode: page header (Cigares title + segmented control) instead of the « Découvrir » title. */
  head?: ReactNode;
  /** Tab mode: « Tout voir » of the « Dans ma cave » search group. */
  onSeeCave?: () => void;
}) {
  const isResults = mode === 'results';
  const gutter = useGutter();
  const desktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const currency = useStore((s) => s.settings.currency);
  const favorites = useStore((s) => s.lists.favorites);
  const favCount = favorites.length;
  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const comparing = useCompare((s) => s.on);

  /* ---- Criteria: URL params are the source on load, state is the source afterwards ---- */
  const params = useLocalSearchParams<CriteriaParams>();
  const paramKey = CRITERIA_KEYS.map((k) => params[k] ?? '').join('|');
  const urlKey = useMemo(() => criteriaKey(criteriaFromParams(params)), [paramKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [c, setC] = useState<Criteria>(() => {
    const init = criteriaFromParams(params);
    // Cigares tab: the search text is shared with Ma cave (it wins over a stale URL `q`).
    const shared = useCigaresQuery.getState().q;
    return !isResults && shared != null ? { ...init, q: shared } : init;
  });
  const [sheet, setSheet] = useState(false);
  const key = criteriaKey(c);
  // Latest criteria for the URL handlers below (declared first: effects run in order).
  const cRef = useRef(c);
  useEffect(() => {
    cRef.current = c;
  });
  const q = useDeferredValue(c.q);

  /* ---- Tab mode: keep the search text in sync with the shared Cigares search ---- */
  const sharedQ = useCigaresQuery((s) => s.q);
  useEffect(() => {
    if (!isResults) setCigaresQuery(c.q);
  }, [c.q, isResults]);
  useEffect(() => {
    if (!isResults && sharedQ != null && sharedQ !== cRef.current.q) setC((cur) => ({ ...cur, q: sharedQ }));
  }, [sharedQ, isResults]);

  const patch = useCallback((p: Partial<Criteria>) => setC((cur) => ({ ...cur, ...p })), []);
  const setFilter = useCallback((k: FilterKey, v: string | undefined) => setC((cur) => ({ ...cur, filters: { ...cur.filters, [k]: v } })), []);
  const showAll = useCallback((sort: SortKey) => patch({ sort, all: true }), [patch]);
  const apply = useCallback((next: Criteria) => setC({ ...next, filters: { ...next.filters } }), []);

  const { filters, sort, all, fav: favOnly } = c;
  const activeCount = FILTERS.filter((f) => filters[f.key]).length + (favOnly ? 1 : 0);
  const sorted = sort !== DEFAULT_SORT;
  const browsing = isResults || q.trim().length > 0 || activeCount > 0 || all || sorted;
  const only = favOnly ? favSet : null;

  const results = useMemo(() => (browsing ? search(q, filters, sort, only) : []), [browsing, q, filters, sort, only]);
  const sheetCount = useMemo(() => (sheet ? search(q, filters, sort, only).length : 0), [sheet, q, filters, sort, only]);
  const ideas = useMemo(
    () => (browsing && results.length === 0 && !favOnly ? relaxations(q, filters) : []),
    [browsing, results.length, q, filters, favOnly],
  );

  /* ---- Scroll: results right under the pinned bar when criteria change, position kept otherwise ---- */
  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void }>(null);
  const titleH = useRef(0);
  const scrollY = useRef(0);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);
  const shownKey = `${key}|${q}`;
  const lastShown = useRef(shownKey);
  useEffect(() => {
    if (lastShown.current === shownKey) {
      // Same criteria: the screen is shown again (back from a cigar page). Put the list back
      // where it was; web drops the scroll offset of hidden screens.
      const y = scrollY.current;
      if (y > 0) requestAnimationFrame(() => scrollRef.current?.scrollTo({ y, animated: false }));
      return;
    }
    lastShown.current = shownKey;
    if (scrollY.current > titleH.current + 1) scrollRef.current?.scrollTo({ y: titleH.current, animated: false });
  }, [shownKey]);

  /* ---- URL → state (deep link, reload, history); ignores the echo of our own writes ---- */
  const written = useRef(urlKey);
  useEffect(() => {
    if (urlKey === written.current) return;
    written.current = urlKey;
    const cur = cRef.current;
    if (urlKey === criteriaKey(cur)) return;
    const next = criteriaFromParams(params);
    if (!isResults && isEmptyCriteria(next)) {
      // Tab bar press (bare /discover): keep the current search and put it back in the URL.
      written.current = criteriaKey(cur);
      navigation.setParams({ ...criteriaToParams(cur), n: undefined } as never);
      return;
    }
    // The URL is an external source here (deep link, reload, history): mirror it once.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setC(next);
    setSheet(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlKey]);

  /* ---- State → URL (this screen's own params, never the focused one) ---- */
  useEffect(() => {
    if (key === written.current) return;
    const t = setTimeout(() => {
      written.current = key;
      navigation.setParams({ ...criteriaToParams(cRef.current), n: undefined } as never);
    }, URL_DELAY);
    return () => clearTimeout(t);
  }, [key, navigation]);

  /* ---- « Récemment »: remember a search once it settled, or right away when leaving ---- */
  const pending = useRef<Criteria | null>(null);
  const hasResults = results.length > 0;
  useEffect(() => {
    pending.current = browsing && hasResults && isMeaningful(c) ? c : null;
    if (!pending.current) return;
    const t = setTimeout(() => {
      if (pending.current) rememberSearch(pending.current);
      pending.current = null;
    }, REMEMBER_DELAY);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, browsing, hasResults]);
  useEffect(
    () => () => {
      if (pending.current) rememberSearch(pending.current);
      pending.current = null;
    },
    [],
  );

  const clear = () => apply(EMPTY_CRITERIA);
  const resetFilters = () => patch({ filters: {}, sort: DEFAULT_SORT, fav: false });

  const quickOn = (x: Quick) =>
    x.fav ? favOnly : x.filter ? filters[x.filter[0]] === x.filter[1] : x.sort ? all && sort === x.sort : false;
  const quickTap = (x: Quick) => {
    const on = quickOn(x);
    if (x.fav) patch({ fav: !on });
    else if (x.filter) setFilter(x.filter[0], on ? undefined : x.filter[1]);
    else if (x.sort) {
      if (on) patch({ sort: DEFAULT_SORT, all: false });
      else showAll(x.sort);
    }
  };
  const allOn = browsing && activeCount === 0 && !q.trim() && !sorted;

  /* Removable tokens for everything that is active. */
  const tokens: { key: string; label: string; onRemove: () => void }[] = [
    ...(favOnly ? [{ key: 'fav', label: 'Favoris', onRemove: () => patch({ fav: false }) }] : []),
    ...FILTERS.filter((f) => filters[f.key]).map((f) => ({
      key: f.key,
      label: shortLabel(f.key, filters[f.key]!),
      onRemove: () => setFilter(f.key, undefined),
    })),
    ...(sorted ? [{ key: 'sort', label: sortLabel(sort), onRemove: () => patch({ sort: DEFAULT_SORT }) }] : []),
  ];

  const barBottom = isResults || desktop ? insets.bottom + spacing.lg : insets.bottom + TAB_BAR_CLEARANCE - 28;

  return (
    <CompareScope>
      <View style={{ flex: 1 }}>
        <Screen
          tabs={!isResults}
          header={isResults ? <TopBar title={criteriaLabel(c)} onBack={backOr('/cigares')} /> : undefined}
          stickyHeaderIndices={[1]}
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentStyle={comparing ? { paddingBottom: barBottom + 84 } : undefined}
          {...({ ref: scrollRef } as object)}>
          <View onLayout={(e) => (titleH.current = e.nativeEvent.layout.height)}>
            {!isResults && (
              <>
                {head ?? (
                  <PageTitle
                    title="Découvrir"
                    right={<IconButton icon="construct-outline" label="Outils & guides" onPress={() => router.push('/tools')} />}
                  />
                )}
                {/* Feel it before searching: one big image first, the search bar right under it.
                    Cigares tab (`head`): the shared search stays right under the segmented control,
                    so the image moves below it. */}
                {!browsing && !head && <Feature />}
              </>
            )}
          </View>

          {/* ---- Pinned toolbar: search + filter button, one-tap categories, active tokens ---- */}
          <StickyBar>
            <View style={styles.searchRow}>
              <View style={styles.search}>
                <Glass radius={radius.pill} cheap />
                <View style={styles.searchInner}>
                  <View style={{ position: 'relative', zIndex: 1, flexShrink: 0 }}>
                    <Icon name="search" size={19} color={colors.textMuted} />
                  </View>
                  <TextInput
                    value={c.q}
                    onChangeText={(t) => patch({ q: t })}
                    placeholder="Marque, saveur…"
                    placeholderTextColor={colors.textFaint}
                    style={styles.searchInput}
                    returnKeyType="search"
                    autoCorrect={false}
                    accessibilityLabel="Rechercher un cigare"
                  />
                  {c.q.length > 0 && (
                    <Pressable hitSlop={10} onPress={() => patch({ q: '' })} accessibilityLabel="Effacer la recherche">
                      <Ionicons name="close-circle" size={18} color={colors.textFaint} />
                    </Pressable>
                  )}
                  <ScanShortcut />
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Filtres et tri${activeCount ? ` (${activeCount} actifs)` : ''}`}
                onPress={() => {
                  tap();
                  setSheet(true);
                }}
                style={({ pressed }) => [styles.filterBtn, (activeCount > 0 || sorted) && styles.filterBtnOn, pressed && { opacity: 0.8 }]}>
                <Icon name="sliders" size={21} color={activeCount > 0 || sorted ? colors.onGold : colors.text} active />
                {activeCount + (sorted ? 1 : 0) > 0 && (
                  <View style={styles.bubble}>
                    <Text style={styles.bubbleText}>{activeCount + (sorted ? 1 : 0)}</Text>
                  </View>
                )}
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={[styles.bleed, { marginHorizontal: -gutter }]}
              contentContainerStyle={[styles.pills, { paddingHorizontal: gutter }]}>
              <QuickChip label="Tous" icon="compass" on={allOn} onPress={() => apply({ ...EMPTY_CRITERIA, all: !allOn })} />
              {QUICK.filter((x) => !x.more || quickOn(x)).map((x) => (
                <QuickChip key={x.key} label={x.label} icon={x.icon} on={quickOn(x)} onPress={() => quickTap(x)} />
              ))}
            </ScrollView>

            {tokens.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={[styles.bleed, { marginHorizontal: -gutter }]}
                contentContainerStyle={[styles.pills, { paddingHorizontal: gutter }]}>
                {tokens.map((t) => (
                  <Pressable
                    key={t.key}
                    accessibilityRole="button"
                    accessibilityLabel={`Retirer ${t.label}`}
                    onPress={() => {
                      tap();
                      t.onRemove();
                    }}
                    style={({ pressed }) => [styles.token, pressed && { opacity: 0.7 }]}>
                    <Text style={styles.tokenText}>{t.label}</Text>
                    <Ionicons name="close" size={14} color={colors.gold} />
                  </Pressable>
                ))}
                {tokens.length > 1 && (
                  <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.tokenClear}>
                    <Text style={styles.tokenClearText}>Tout retirer</Text>
                  </Pressable>
                )}
              </ScrollView>
            )}
          </StickyBar>

          <FilterSheet
            visible={sheet}
            onClose={() => setSheet(false)}
            query={q}
            filters={filters}
            setFilter={setFilter}
            sort={sort}
            setSort={showAll}
            only={only}
            favOnly={favOnly}
            setFavOnly={(v) => patch({ fav: v })}
            favCount={favCount}
            resultCount={sheetCount}
            onReset={resetFilters}
          />

          {browsing ? (
            <View>
              {!isResults && onSeeCave && q.trim().length > 0 && (
                <CaveMatches q={q} onAll={onSeeCave} footer={<GroupHead title="Catalogue" />} />
              )}
              {results.length > 0 && <View style={styles.resultsHead}>
                <View style={{ flex: 1 }}>
                  {/* Nothing found: the card below says it, no « 0 cigare » / sort line above it. */}
                  {results.length > 0 && (
                    <>
                      <Text style={styles.resultsCount}>
                        {results.length} cigare{results.length > 1 ? 's' : ''}
                      </Text>
                      <Pressable accessibilityRole="button" onPress={() => setSheet(true)} style={styles.sortLink}>
                        <T variant="small">Triés : {sortLabel(sort).toLowerCase()}</T>
                        <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
                      </Pressable>
                    </>
                  )}
                </View>
                {results.length > 1 && !comparing && (
                  <IconButton icon="git-compare-outline" label="Comparer" onPress={() => useCompare.getState().start()} />
                )}
                {!isResults && <IconButton icon="close" label="Effacer la recherche" onPress={clear} />}
              </View>}

              {results.length === 0 ? (
                <Card style={{ gap: spacing.md, alignItems: 'center', paddingVertical: spacing.xxl, marginTop: spacing.lg }}>
                  <View style={styles.emptyIcon}>
                    <Ionicons name="search" size={26} color={colors.gold} />
                  </View>
                  <T variant="h3" style={{ textAlign: 'center' }}>{favOnly && favCount === 0 ? 'Pas encore de favori' : 'Aucun cigare ne correspond'}</T>
                  {favOnly && favCount === 0 && (
                    <T variant="small" style={{ textAlign: 'center' }}>Touchez le cœur d’une carte.</T>
                  )}
                  {ideas.length > 0 ? (
                    <>
                      <T variant="small" style={{ textAlign: 'center' }}>Essayez plutôt :</T>
                      <View style={styles.wrapCenter}>
                        {ideas.map((r) => (
                          <Chip key={r.label} label={`${r.label} · ${r.count}`} icon="arrow-undo-outline" onPress={() => patch({ q: r.next.query, filters: r.next.filters })} />
                        ))}
                      </View>
                    </>
                  ) : (
                    <>
                      <T variant="small" style={{ textAlign: 'center' }}>Recherches populaires :</T>
                      <View style={styles.wrapCenter}>
                        {POPULAR_SEARCHES.map((s) => (
                          <Chip key={s} label={s} onPress={() => patch({ filters: {}, q: s })} />
                        ))}
                      </View>
                    </>
                  )}
                  {!isResults && <Button label="Effacer la recherche" icon="close" variant="ghost" onPress={clear} />}
                </Card>
              ) : (
                <View style={{ gap: spacing.xl }}>
                  <CatalogGrid cigars={results} currency={currency} />
                  {results.length < CATALOG.length && (
                    <Button label="Voir tout le catalogue" variant="ghost" icon="grid-outline" onPress={() => apply({ ...EMPTY_CRITERIA, all: true })} />
                  )}
                </View>
              )}
            </View>
          ) : (
            <View>
              {head && (
                <View style={{ marginTop: spacing.md }}>
                  <Feature />
                </View>
              )}
              <Home currency={currency} favorites={favorites} onApply={apply} onShowAll={showAll} />
            </View>
          )}
        </Screen>
        <CompareBar bottom={barBottom} />
        <ConsumeHost />
      </View>
    </CompareScope>
  );
}

/** Rows rendered on the first frame; the rest arrives on idle (long result lists stay snappy). */
const FIRST_ROWS = 4;

/**
 * « Tout voir » grid: the same editorial cards as the Découvrir rails, 2 columns on phones,
 * ~200 px auto-fill columns on desktop. Card width comes from the measured container so
 * every gap is equal and the last row stays left-aligned at the same width.
 */
export const CatalogGrid = memo(function CatalogGrid({
  cigars,
  currency,
}: {
  cigars: CatalogCigar[];
  currency: Settings['currency'];
  /** @deprecated Cards show the same controls as Ma cave everywhere; ignored. */
  action?: (c: CatalogCigar) => ReactNode;
}) {
  const { gap, cols, card, onLayout } = useGridWidth();
  const idle = useIdle();
  const shown = idle ? cigars : cigars.slice(0, cols * FIRST_ROWS);
  return (
    <View onLayout={onLayout} style={[styles.cards, { columnGap: gap }]}>
      {shown.map((x) => (
        <CatalogCard key={x.id} cigar={x} currency={currency} width={card} />
      ))}
    </View>
  );
});

/**
 * Découvrir home (no criteria). Memoized: typing in the search bar never re-renders the rails.
 * First frame: recent searches, the light entry cards and ONE rail (the first one shown);
 * the other rails and sections arrive on the first idle frame.
 */
const Home = memo(function Home({
  currency,
  favorites,
  onApply,
  onShowAll,
}: {
  currency: Settings['currency'];
  favorites: string[];
  onApply: (c: Criteria) => void;
  onShowAll: (s: SortKey) => void;
}) {
  const idle = useIdle();
  const wishCount = useStore((s) => s.lists.wishlist.length);
  const recentSearches = usePrefs((s) => s.recentSearches);
  const forgetSearch = usePrefs((s) => s.forgetSearch);
  const recentCigars = useRecentCigars();
  // Newest favourite first, like the Favoris page.
  const favCigars = useMemo(
    () => [...favorites].reverse().map((id) => catalogById(id)).filter((x): x is CatalogCigar => !!x).slice(0, 10),
    [favorites],
  );
  const favCount = favorites.length;

  // First frame: the hero (above) + ONE rail; everything else arrives on idle.
  return (
    <View>
      <RailTitle title="Les mieux notés" onAll={() => onShowAll('rating')} first />
      <Rail>
        {TOP_RATED.map((x) => (
          <CatalogCard key={x.id} cigar={x} currency={currency} />
        ))}
      </Rail>

      {idle ? (
        <>
          {recentCigars.length > 0 && (
            <>
              <RailTitle title="Vus récemment" />
              <Rail>
                {recentCigars.map((x) => (
                  <CatalogCard key={x.id} cigar={x} currency={currency} />
                ))}
              </Rail>
            </>
          )}

          {favCigars.length > 0 && (
            <>
              <RailTitle title="Mes favoris" onAll={() => router.push('/favorites')} />
              <Rail>
                {favCigars.map((x) => (
                  <CatalogCard key={x.id} cigar={x} currency={currency} />
                ))}
              </Rail>
            </>
          )}

          {recentSearches.length > 0 && <RecentSearches items={recentSearches} onApply={onApply} onForget={forgetSearch} />}

          <BelowFold currency={currency} favCount={favCount} wishCount={wishCount} onShowAll={onShowAll} />
        </>
      ) : (
        // Holds the page height so the scroll bar doesn't jump when the rest arrives.
        <View style={{ height: 1400 }} />
      )}
    </View>
  );
});

const BelowFold = memo(function BelowFold({
  currency,
  favCount,
  wishCount,
  onShowAll,
}: {
  currency: Settings['currency'];
  favCount: number;
  wishCount: number;
  onShowAll: (s: SortKey) => void;
}) {
  const gutter = useGutter();
  return (
    <>
      {BEGINNER.length > 1 && (
        <>
          <RailTitle title="Pour débuter" onAll={() => onShowAll('mild')} />
          <Rail>
            {BEGINNER.map((x) => (
              <CatalogCard key={x.id} cigar={x} currency={currency} />
            ))}
          </Rail>
        </>
      )}

      <RailTitle title="Puissants" onAll={() => onShowAll('strong')} />
      <Rail>
        {STRONG.map((x) => (
          <CatalogCard key={x.id} cigar={x} currency={currency} />
        ))}
      </Rail>

      <Button
        label="Tout le catalogue"
        icon="grid-outline"
        variant="secondary"
        style={{ marginTop: spacing.xxxl, alignSelf: 'center', paddingHorizontal: spacing.xxl }}
        onPress={() => onShowAll('rating')}
      />

      <RailTitle title="Guides" onAll={() => router.push('/guides')} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.bleed, { marginHorizontal: -gutter }]}
        contentContainerStyle={[styles.pills, { paddingHorizontal: gutter, gap: spacing.md }]}>
        {GUIDES.map((g) => (
          <Pressable
            key={g.slug}
            accessibilityRole="link"
            accessibilityLabel={g.title}
            onPress={() => {
              tap();
              router.push({ pathname: '/guides/[slug]', params: { slug: g.slug } });
            }}
            style={({ pressed }) => [styles.guide, pressed && { opacity: 0.8 }]}>
            <Ionicons name={g.icon} size={22} color={colors.gold} />
            <Text style={styles.guideTitle} numberOfLines={3}>{g.title}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <RailTitle title="Mes listes" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <ListTile icon="heart" label="Favoris" count={favCount} onPress={() => router.push({ pathname: '/favorites', params: { tab: 'favorites' } })} />
        <ListTile icon="bookmark" label="Envies" count={wishCount} onPress={() => router.push({ pathname: '/favorites', params: { tab: 'wishlist' } })} />
      </View>
    </>
  );
});

/** Big display-font rail title (App Store « Today » rhythm) with a quiet « Tout voir ». */
function RailTitle({ title, onAll, first }: { title: string; onAll?: () => void; first?: boolean }) {
  return (
    <View style={[styles.railHead, first && { marginTop: spacing.xxl }]}>
      <Text style={styles.railTitle} numberOfLines={1}>{title}</Text>
      {onAll && (
        <Pressable hitSlop={10} accessibilityRole="button" accessibilityLabel={`Tout voir : ${title}`} onPress={onAll} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Text style={styles.railAll}>Tout voir</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Cigar of the day among the best-rated ones that have a real photo (stable for the whole day). */
const FEATURE_POOL = [...CATALOG].filter((c) => cigarImage(c.id)).sort((a, b) => b.rating - a.rating).slice(0, 7);
function featureOfTheDay() {
  const pool = FEATURE_POOL.length ? FEATURE_POOL : TOP_RATED;
  const day = Math.floor(Date.now() / 86_400_000);
  return pool[day % pool.length];
}

/** Immersive lead card: one large photo, the name in big type, one quiet line. */
const Feature = memo(function Feature() {
  const desktop = useIsDesktop();
  const gutter = useGutter();
  const { width, height } = useWindowDimensions();
  const [cigar] = useState(featureOfTheDay);
  const photo = cigarImage(cigar.id);
  // Tall enough to feel, short enough that the first rail peeks above the tab bar.
  const h = desktop ? 380 : Math.round(Math.min(Math.max(height * 0.46, 300), 440));
  const words = `${cigar.brand} ${cigar.line}`.split(/\s+/);
  const longest = Math.max(...words.map((x) => x.length));
  const avail = Math.min(width, 1100) - gutter * 2 - spacing.xl * 2;
  const fs = Math.round(Math.min(desktop ? 56 : 38, Math.max(24, avail / (longest * 0.66))));
  const name = `${cigar.brand} ${cigar.line}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`À la une : ${name}`}
      onPress={() => {
        tap();
        openCigar(cigar.id);
      }}
      style={({ pressed }) => [styles.feature, { height: h }, pressed && { opacity: 0.92, transform: [{ scale: 0.995 }] }]}>
      {photo ? (
        <Image source={photo.src} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} priority="high" loading="eager" />
      ) : (
        <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      )}
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', colors.bg + '8C', colors.bg + 'F2']}
        locations={[0.3, 0.68, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.featureCopy}>
        <Text style={styles.featureEyebrow}>À LA UNE</Text>
        <Text style={[styles.featureTitle, { fontSize: fs, lineHeight: Math.round(fs * 1.02) }]} numberOfLines={4}>
          {name.toUpperCase()}
        </Text>
        <Text style={styles.featureMeta} numberOfLines={1}>
          {cigar.vitola} · {cigar.country}
        </Text>
      </View>
    </Pressable>
  );
});

/** « Récemment »: last search / filter sets, one tap to re-apply, × to forget. */
function RecentSearches({ items, onApply, onForget }: { items: Criteria[]; onApply: (c: Criteria) => void; onForget: (c: Criteria) => void }) {
  const gutter = useGutter();
  return (
    <>
      <RailTitle title="Recherches récentes" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={[styles.bleed, { marginHorizontal: -gutter }]}
        contentContainerStyle={[styles.pills, { paddingHorizontal: gutter }]}>
        {items.map((it) => {
          const label = criteriaLabel(it);
          return (
            <View key={criteriaKey(it)} style={styles.recent}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Relancer ${label}`}
                onPress={() => {
                  tap();
                  onApply(it);
                }}
                style={({ pressed }) => [styles.recentMain, pressed && { opacity: 0.7 }]}>
                <Ionicons name="time-outline" size={15} color={colors.textMuted} />
                <Text style={styles.recentText} numberOfLines={1}>{label}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Oublier ${label}`}
                hitSlop={8}
                onPress={() => {
                  tap();
                  onForget(it);
                }}
                style={({ pressed }) => [styles.recentX, pressed && { opacity: 0.6 }]}>
                <Ionicons name="close" size={14} color={colors.textFaint} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </>
  );
}

function QuickChip({ label, icon, on, onPress }: { label: string; icon: IconGlyph; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.quick, on && styles.quickOn, pressed && { opacity: 0.8 }]}>
      <Icon name={icon} size={15} color={on ? colors.onGold : colors.textMuted} active={on} />
      <Text style={[styles.quickText, on && { color: colors.onGold }]}>{label}</Text>
    </Pressable>
  );
}

function ListTile({ icon, label, count, onPress }: { icon: IconName; label: string; count: number; onPress: () => void }) {
  // iPhone SE / 320 px: smaller count so the label keeps its room.
  const narrow = useWindowDimensions().width < 360;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.listTile, pressed && { opacity: 0.8 }]}
      accessibilityLabel={`${label} : ${count}`}>
      <Ionicons name={icon} size={20} color={colors.gold} />
      <Text style={[styles.listLabel, { flex: 1, minWidth: 0 }]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.listCount, narrow && styles.listCountNarrow]}>{count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  origin: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    height: 34,
    paddingHorizontal: 13,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.goldDeep,
  },
  originText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold, flexShrink: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  search: { flex: 1, minWidth: 0, height: 46, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  filterBtnOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  bubble: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 13, color: '#fff' },
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    flexShrink: 0,
  },
  quickOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  quickText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text, flexShrink: 0 },
  token: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.goldDeep,
    flexShrink: 0,
  },
  tokenText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.gold },
  tokenClear: { height: 30, justifyContent: 'center', paddingHorizontal: 6 },
  tokenClearText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted, textDecorationLine: 'underline' },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingLeft: 12,
    paddingRight: 4,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    flexShrink: 0,
  },
  recentMain: { flexDirection: 'row', alignItems: 'center', gap: 6, height: '100%' },
  recentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, maxWidth: 220 },
  recentX: { width: 28, height: 28, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  sortLink: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start' },
  searchInput: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 16, color: colors.text, outlineStyle: 'none' } as object,
  bleed: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  pills: { gap: spacing.sm, paddingHorizontal: spacing.xl, alignItems: 'center' },
  resultsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.md },
  resultsCount: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.text },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  wrapCenter: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  guide: {
    width: 150,
    height: 132,
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  guideTitle: { fontFamily: fonts.displaySemi, fontSize: 15, lineHeight: 19, color: colors.text },
  railHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.xxxl + 4, marginBottom: spacing.lg },
  railTitle: { flex: 1, minWidth: 0, fontFamily: fonts.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.5, color: colors.text },
  railAll: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  feature: {
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  featureCopy: { position: 'absolute', left: spacing.xl, right: spacing.xl, bottom: spacing.xl, gap: spacing.sm },
  featureEyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 2.4, color: 'rgba(251,246,239,0.7)' },
  featureTitle: { fontFamily: fonts.display, letterSpacing: -1.2, color: '#FBF6EF' },
  featureMeta: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(251,246,239,0.72)' },
  listTile: {
    flex: 1,
    minWidth: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  listLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  listCount: { fontFamily: fonts.display, fontSize: 24, color: colors.gold, flexShrink: 0 },
  listCountNarrow: { fontSize: 18 },
});
