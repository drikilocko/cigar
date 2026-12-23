import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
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

import { CatalogCard, CatalogRow, Rail, useGutter } from '@/components/discover';
import { FilterSheet } from '@/components/discover/filter-sheet';
import { Icon, type IconGlyph } from '@/components/icons';
import { Button, Card, Chip, Glass, IconButton, PageTitle, Screen, SectionHeader, StickyBar, T, tap, type IconName } from '@/components/ui';
import {
  DEFAULT_SORT,
  FILTER_KEYS,
  FILTERS,
  POPULAR_SEARCHES,
  filterDef,
  isSortKey,
  relaxations,
  search,
  shortLabel,
  sortLabel,
  strengthGroup,
  type FilterKey,
  type Filters,
  type SortKey,
} from '@/data/browse';
import { CATALOG, catalogById } from '@/data/catalog';
import { GUIDES } from '@/data/guides';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import { type CatalogCigar } from '@/types';

const TOP_RATED = [...CATALOG].sort((a, b) => b.rating - a.rating).slice(0, 6);
const BEGINNER = CATALOG.filter((c) => c.strength === 'Légère' || c.strength === 'Légère-Moyenne').sort((a, b) => b.rating - a.rating).slice(0, 6);
const STRONG = CATALOG.filter((c) => c.strength === 'Corsée' || c.strength === 'Moyenne-Corsée').sort((a, b) => b.rating - a.rating).slice(0, 6);

const PARAM_KEYS = ['q', 'sort', 'all', 'n', 'fav', ...FILTER_KEYS] as const;

/** One-tap categories in the pinned bar. Each maps onto the same filter model as the sheet. */
type Quick = { key: string; label: string; icon: IconGlyph; filter?: [FilterKey, string]; sort?: SortKey; fav?: boolean };
const QUICK: Quick[] = [
  { key: 'fav', label: 'Favoris', icon: 'heart', fav: true },
  { key: 'pop', label: 'Populaires', icon: 'star', sort: 'popular' },
  { key: 'doux', label: 'Doux', icon: 'drop', filter: ['strength', 'doux'] },
  { key: 'moyen', label: 'Moyen', icon: 'flame', filter: ['strength', 'moyen'] },
  { key: 'corse', label: 'Corsé', icon: 'flame', filter: ['strength', 'corse'] },
  { key: 'cheap', label: 'Pas chers', icon: 'sparkle', filter: ['price', 'petit'] },
  { key: 'cuba', label: 'Cuba', icon: 'pin', filter: ['country', 'Cuba'] },
  { key: 'nica', label: 'Nicaragua', icon: 'pin', filter: ['country', 'Nicaragua'] },
  { key: 'rd', label: 'Rép. dominicaine', icon: 'pin', filter: ['country', 'République dominicaine'] },
  { key: 'long', label: 'Longue soirée', icon: 'clock', filter: ['vitola', 'Churchill'] },
];

export default function Discover() {
  const gutter = useGutter();
  const currency = useStore((s) => s.settings.currency);
  const lists = useStore((s) => s.lists);
  const favCount = lists.favorites.length;
  const wishCount = lists.wishlist.length;
  const favSet = useMemo(() => new Set(lists.favorites), [lists.favorites]);
  const favCigars = useMemo(
    () => lists.favorites.map((id) => catalogById(id)).filter((c): c is CatalogCigar => !!c).slice(0, 10),
    [lists.favorites],
  );

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT);
  const [all, setAll] = useState(false);
  const [favOnly, setFavOnly] = useState(false);
  const [sheet, setSheet] = useState(false);
  const q = useDeferredValue(query);

  const activeCount = FILTERS.filter((f) => filters[f.key]).length + (favOnly ? 1 : 0);
  const sorted = sort !== DEFAULT_SORT;
  const browsing = q.trim().length > 0 || activeCount > 0 || all || sorted;
  const only = favOnly ? favSet : null;

  const results = useMemo(() => (browsing ? search(q, filters, sort, only) : []), [browsing, q, filters, sort, only]);
  const sheetCount = useMemo(() => (sheet ? search(q, filters, sort, only).length : 0), [sheet, q, filters, sort, only]);
  const ideas = useMemo(
    () => (browsing && results.length === 0 && !favOnly ? relaxations(q, filters) : []),
    [browsing, results.length, q, filters, favOnly],
  );

  /* ---- Keep results right under the pinned bar when criteria change ---- */
  const scrollRef = useRef<{ scrollTo: (o: { y: number; animated?: boolean }) => void }>(null);
  const titleH = useRef(0);
  const scrollY = useRef(0);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);
  const criteria = `${q}|${JSON.stringify(filters)}|${sort}|${all}|${favOnly}`;
  useEffect(() => {
    if (scrollY.current > titleH.current + 1) scrollRef.current?.scrollTo({ y: titleH.current, animated: false });
  }, [criteria]);

  /* ---- Deep links: /discover?country=Cuba&sort=price-asc… ---- */
  const params = useLocalSearchParams<Partial<Record<(typeof PARAM_KEYS)[number], string>>>();
  const paramKey = PARAM_KEYS.map((k) => params[k] ?? '').join('|');
  useEffect(() => {
    if (!PARAM_KEYS.some((k) => params[k])) return;
    const f: Filters = {};
    FILTER_KEYS.forEach((k) => {
      let v = params[k];
      if (k === 'strength' && v && !filterDef(k).options.some((o) => o.value === v)) v = strengthGroup(v);
      if (v && filterDef(k).options.some((o) => o.value === v)) f[k] = v;
    });
    setQuery(params.q ?? '');
    setFilters(f);
    setSort(isSortKey(params.sort) ? params.sort : DEFAULT_SORT);
    setAll(params.all === '1' || isSortKey(params.sort));
    setFavOnly(params.fav === '1');
    setSheet(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey]);

  const clear = () => {
    setQuery('');
    setFilters({});
    setSort(DEFAULT_SORT);
    setAll(false);
    setFavOnly(false);
  };
  const resetFilters = () => {
    setFilters({});
    setSort(DEFAULT_SORT);
    setFavOnly(false);
  };
  const setFilter = (k: FilterKey, v: string | undefined) => setFilters((f) => ({ ...f, [k]: v }));
  const showAll = (s: SortKey) => {
    setSort(s);
    setAll(true);
  };

  const quickOn = (c: Quick) =>
    c.fav ? favOnly : c.filter ? filters[c.filter[0]] === c.filter[1] : c.sort ? all && sort === c.sort : false;
  const quickTap = (c: Quick) => {
    const on = quickOn(c);
    if (c.fav) setFavOnly(!on);
    else if (c.filter) setFilter(c.filter[0], on ? undefined : c.filter[1]);
    else if (c.sort) {
      if (on) setSort(DEFAULT_SORT), setAll(false);
      else showAll(c.sort);
    }
  };
  const allOn = browsing && activeCount === 0 && !q.trim() && !sorted;

  /* Removable tokens for everything that is active. */
  const tokens: { key: string; label: string; onRemove: () => void }[] = [
    ...(favOnly ? [{ key: 'fav', label: 'Favoris', onRemove: () => setFavOnly(false) }] : []),
    ...FILTERS.filter((f) => filters[f.key]).map((f) => ({
      key: f.key,
      label: shortLabel(f.key, filters[f.key]!),
      onRemove: () => setFilter(f.key, undefined),
    })),
    ...(sorted ? [{ key: 'sort', label: sortLabel(sort), onRemove: () => setSort(DEFAULT_SORT) }] : []),
  ];

  return (
    <Screen
      tabs
      stickyHeaderIndices={[1]}
      onScroll={onScroll}
      scrollEventThrottle={32}
      {...({ ref: scrollRef } as object)}>
      <View onLayout={(e) => (titleH.current = e.nativeEvent.layout.height)}>
        <PageTitle
          title="Découvrir"
          subtitle={`${CATALOG.length} cigares de référence à explorer`}
          right={<IconButton icon="construct-outline" label="Outils & guides" onPress={() => router.push('/tools')} />}
        />
      </View>

      {/* ---- Pinned toolbar: search + filter button, one-tap categories, active tokens ---- */}
      <StickyBar>
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Glass radius={radius.pill} />
            <View style={styles.searchInner}>
            <Icon name="search" size={19} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Marque, pays, saveur…"
              placeholderTextColor={colors.textFaint}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="Rechercher un cigare"
            />
            {query.length > 0 && (
              <Pressable hitSlop={10} onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche">
                <Ionicons name="close-circle" size={18} color={colors.textFaint} />
              </Pressable>
            )}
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
          <QuickChip
            label="Tous"
            icon="compass"
            on={allOn}
            onPress={() => {
              resetFilters();
              setQuery('');
              setAll(!allOn);
            }}
          />
          {QUICK.map((c) => (
            <QuickChip
              key={c.key}
              label={c.label}
              icon={c.icon}
              count={c.fav ? favCount : undefined}
              on={quickOn(c)}
              onPress={() => quickTap(c)}
            />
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
        setSort={(s) => {
          setSort(s);
          setAll(true);
        }}
        only={only}
        favOnly={favOnly}
        setFavOnly={setFavOnly}
        favCount={favCount}
        resultCount={sheetCount}
        onReset={resetFilters}
      />

      {browsing ? (
        <View>
          <View style={styles.resultsHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.resultsCount}>
                {results.length} cigare{results.length > 1 ? 's' : ''}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setSheet(true)} style={styles.sortLink}>
                <T variant="small">Triés : {sortLabel(sort).toLowerCase()}</T>
                <Ionicons name="chevron-down" size={13} color={colors.textMuted} />
              </Pressable>
            </View>
            <Button label="Effacer" icon="close" size="sm" variant="secondary" onPress={clear} />
          </View>

          {results.length === 0 ? (
            <Card style={{ gap: spacing.md, alignItems: 'center', paddingVertical: spacing.xxl }}>
              <View style={styles.emptyIcon}>
                <Ionicons name="search" size={26} color={colors.gold} />
              </View>
              <T variant="h3" style={{ textAlign: 'center' }}>{favOnly && favCount === 0 ? 'Pas encore de favori' : 'Aucun cigare ne correspond'}</T>
              {favOnly && favCount === 0 && (
                <T variant="small" style={{ textAlign: 'center' }}>Touchez le cœur sur une carte pour la retrouver ici en un geste.</T>
              )}
              {ideas.length > 0 ? (
                <>
                  <T variant="small" style={{ textAlign: 'center' }}>Essayez plutôt :</T>
                  <View style={styles.wrapCenter}>
                    {ideas.map((r) => (
                      <Chip
                        key={r.label}
                        label={`${r.label} · ${r.count}`}
                        icon="arrow-undo-outline"
                        onPress={() => {
                          setQuery(r.next.query);
                          setFilters(r.next.filters);
                        }}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <T variant="small" style={{ textAlign: 'center' }}>Recherches populaires :</T>
                  <View style={styles.wrapCenter}>
                    {POPULAR_SEARCHES.map((s) => (
                      <Chip
                        key={s}
                        label={s}
                        onPress={() => {
                          setFilters({});
                          setQuery(s);
                        }}
                      />
                    ))}
                  </View>
                </>
              )}
              <Button label="Trouver le cigare parfait" icon="sparkles" onPress={() => router.push('/finder')} style={{ marginTop: spacing.sm }} />
            </Card>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {results.map((c) => (
                <CatalogRow key={c.id} cigar={c} currency={currency} />
              ))}
              {results.length < CATALOG.length && (
                <Button label="Voir tout le catalogue" variant="ghost" icon="grid-outline" onPress={() => { setQuery(''); setFilters({}); setAll(true); }} />
              )}
            </View>
          )}
        </View>
      ) : (
        <View>
          {favCigars.length > 0 && (
            <>
              <SectionHeader title="Mes favoris" action="Tout voir" onAction={() => router.push('/favorites')} />
              <Rail>
                {favCigars.map((c) => (
                  <CatalogCard key={c.id} cigar={c} currency={currency} />
                ))}
              </Rail>
            </>
          )}

          {/* Guided entry points */}
          <Card style={styles.finder} onPress={() => router.push('/finder')}>
            <View style={styles.finderIcon}>
              <Ionicons name="sparkles" size={24} color={colors.onGold} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">Trouver le cigare parfait</T>
              <T variant="small">4 questions, des recommandations sur mesure</T>
            </View>
            <Ionicons name="arrow-forward" size={20} color={colors.gold} />
          </Card>
          <Card style={styles.tonight} onPress={() => router.push('/tonight')}>
            <View style={styles.tonightIcon}>
              <Ionicons name="moon" size={20} color={colors.gold} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">Que fumer ce soir ?</T>
              <T variant="small">Selon votre temps, votre humeur et votre boisson</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Card>

          <SectionHeader title="Les mieux notés" action="Tout voir" onAction={() => showAll('rating')} />
          <Rail>
            {TOP_RATED.map((c) => (
              <CatalogCard key={c.id} cigar={c} currency={currency} />
            ))}
          </Rail>

          <SectionHeader title="Pour débuter" action="Tout voir" onAction={() => showAll('mild')} />
          <Rail>
            {BEGINNER.map((c) => (
              <CatalogCard key={c.id} cigar={c} currency={currency} />
            ))}
          </Rail>

          <SectionHeader title="Puissants" action="Tout voir" onAction={() => showAll('strong')} />
          <Rail>
            {STRONG.map((c) => (
              <CatalogCard key={c.id} cigar={c} currency={currency} />
            ))}
          </Rail>

          <Card style={styles.browseAll} onPress={() => showAll('rating')}>
            <Ionicons name="grid-outline" size={20} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label">Parcourir tout le catalogue</T>
              <T variant="small">{CATALOG.length} cigares · filtres et tri toujours à portée</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Card>

          <Card style={styles.browseAll} onPress={() => router.push('/tools')}>
            <Ionicons name="construct-outline" size={20} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label">Outils & guides</T>
              <T variant="small">Jauge de diamètre, formes, capes, classements</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Card>

          <SectionHeader title="Guides" action="Tous les guides" onAction={() => router.push('/guides')} />
          <View style={styles.grid}>
            {GUIDES.map((g) => (
              <Card
                key={g.slug}
                style={styles.guide}
                onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: g.slug } })}>
                <View style={styles.guideIcon}>
                  <Ionicons name={g.icon} size={20} color={colors.gold} />
                </View>
                <T variant="label" numberOfLines={2}>{g.title}</T>
                <T variant="small" numberOfLines={2}>{g.subtitle}</T>
              </Card>
            ))}
          </View>

          <SectionHeader title="Mes listes" action="Ouvrir" onAction={() => router.push('/favorites')} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <ListTile icon="heart" label="Favoris" count={favCount} active={false} onPress={() => router.push('/favorites')} />
            <ListTile icon="bookmark" label="Envies" count={wishCount} active={false} onPress={() => router.push('/favorites')} />
          </View>
          {favCount + wishCount === 0 && (
            <T variant="small" style={{ marginTop: spacing.sm }}>
              Touchez le cœur sur n’importe quel cigare pour le retrouver ici.
            </T>
          )}
        </View>
      )}
    </Screen>
  );
}

function QuickChip({ label, icon, on, count, onPress }: { label: string; icon: IconGlyph; on: boolean; count?: number; onPress: () => void }) {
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
      <Icon name={icon} size={16} color={on ? colors.onGold : colors.gold} active={on} />
      <Text style={[styles.quickText, on && { color: colors.onGold }]}>{label}</Text>
      {count != null && count > 0 && (
        <View style={[styles.quickCount, on && { backgroundColor: 'rgba(0,0,0,0.18)' }]}>
          <Text style={[styles.quickCountText, on && { color: colors.onGold }]}>{count}</Text>
        </View>
      )}
    </Pressable>
  );
}

function ListTile({
  icon,
  label,
  count,
  active,
  onPress,
}: {
  icon: IconName;
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  // iPhone SE / 320 px: smaller count so the label keeps its room.
  const narrow = useWindowDimensions().width < 360;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityState={{ expanded: active }}
      style={({ pressed }) => [styles.listTile, active && { borderColor: colors.gold }, pressed && { opacity: 0.8 }]}
      accessibilityLabel={`${label} : ${count}`}>
      <Ionicons name={icon} size={20} color={colors.gold} />
      <Text style={[styles.listLabel, { flex: 1, minWidth: 0 }]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.listCount, narrow && styles.listCountNarrow]}>{count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  search: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderRadius: radius.pill, borderCurve: 'continuous',
    overflow: 'hidden',
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 15, borderCurve: 'continuous',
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
    borderRadius: 10, borderCurve: 'continuous',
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
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    flexShrink: 0,
  },
  quickOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  quickText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text, flexShrink: 0 },
  quickCount: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  quickCountText: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.gold },
  token: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.goldDeep,
    flexShrink: 0,
  },
  tokenText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.gold },
  tokenClear: { height: 30, justifyContent: 'center', paddingHorizontal: 6 },
  tokenClearText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted, textDecorationLine: 'underline' },
  sortLink: { flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start' },
  searchInput: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 16, color: colors.text, outlineStyle: 'none' } as object,
  bleed: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  pills: { gap: spacing.sm, paddingHorizontal: spacing.xl, alignItems: 'center' },
  resultsHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg, marginBottom: spacing.md },
  resultsCount: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.text },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  wrapCenter: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  finder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    backgroundColor: '#2A2112',
    borderColor: colors.goldDeep,
    paddingVertical: spacing.xl,
  },
  finderIcon: { width: 50, height: 50, borderRadius: 25, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tonight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  tonightIcon: { width: 42, height: 42, borderRadius: 21, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  browseAll: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  guide: { flexGrow: 1, flexBasis: '46%', gap: 6, minHeight: 120 },
  guideIcon: { width: 38, height: 38, borderRadius: 19, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  listTile: {
    flex: 1,
    minWidth: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  listLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  listCount: { fontFamily: fonts.display, fontSize: 24, color: colors.gold, flexShrink: 0 },
  listCountNarrow: { fontSize: 18 },
});
