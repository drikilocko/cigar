import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Chip, EmptyState, Screen, StickyBar } from '@/components/ui';
import { CIGAR_SORTS, CigarList, buildRows, matchRow, sortRows, useGridWidth, type CigarRow, type CigarSort } from '@/components/cellar/cigar-list';
import { useStickyList } from '@/components/cellar/list-tools';
import { GroupHead, SearchField, ToolButton, setCigaresQuery, useCigaresQuery } from '@/components/cigares/shared';
import { CatalogGrid } from '@/components/discover/browser';
import { DEFAULT_SORT, search } from '@/data/browse';
import { alertState, isTriggered, useStockAlerts } from '@/lib/alerts';
import { usePageGutter } from '@/lib/layout';
import { useStore } from '@/store';
import { spacing } from '@/theme';

/** Catalogue rows shown under « Dans ma cave » when searching from Ma cave. */
const CATALOG_PREVIEW_ROWS = 3;

/**
 * « Ma cave » segment of the Cigares tab: shared search, sort, one-tap filter chips
 * (humidors included) and the cave grid. A typed search also lists catalogue matches
 * under the cave ones, so there is never a need to switch segment to find a cigar.
 */
export function CaveView({ head, onExplore }: { head: ReactNode; onExplore: () => void }) {
  const items = useStore((s) => s.items);
  const humidors = useStore((s) => s.humidors);
  const logs = useStore((s) => s.logs);
  const currency = useStore((s) => s.settings.currency);
  const query = useCigaresQuery((s) => s.q) ?? '';
  const gutter = usePageGutter();

  const [picked, setFilter] = useState<string>('all'); // all | ready | empty | low | humidor id
  const alertCount = useStockAlerts().triggered.length;
  const [sort, setSort] = useState<CigarSort>('date');
  const [reverse, setReverse] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  // A humidor used as filter may have been deleted meanwhile.
  const filter = ['all', 'ready', 'empty', 'low'].includes(picked) || humidors.some((h) => h.id === picked) ? picked : 'all';

  // The field shows each keystroke at once; the (heavy) result list follows at low priority,
  // interruptible, so typing never waits for a whole grid re-render (low-end phones).
  const deferredQuery = useDeferredValue(query);
  const q = deferredQuery.trim();
  const searching = q.length > 0;
  const allRows = useMemo(() => buildRows(items, logs), [items, logs]);
  const rows = useMemo<CigarRow[]>(() => {
    let list = allRows.filter((r) => matchRow(r, q));
    if (filter === 'ready') list = list.filter((r) => r.stock > 0 && r.days >= 30);
    else if (filter === 'empty') list = list.filter((r) => r.stock === 0);
    else if (filter === 'low') list = list.filter((r) => isTriggered(alertState(r.item)));
    else if (filter !== 'all') list = list.filter((r) => r.item.humidorId === filter);
    return sortRows(list, sort, reverse);
  }, [allRows, q, filter, sort, reverse]);

  // Catalogue matches not already in the cave (those show above, with their stock).
  const owned = useMemo(() => new Set(items.map((i) => i.catalogId).filter(Boolean)), [items]);
  const catalog = useMemo(() => (searching ? search(q, {}, DEFAULT_SORT, null).filter((c) => !owned.has(c.id)) : []), [searching, q, owned]);
  const { cols } = useGridWidth();
  const catalogShown = catalog.slice(0, cols * CATALOG_PREVIEW_ROWS);

  const resetKey = `${q}|${filter}|${sort}|${reverse}`;
  const { limit, screenProps, onHeadLayout } = useStickyList(rows.length, resetKey);

  const hasItems = items.length > 0;
  const sorted = sort !== 'date' || reverse;
  const desc = (CIGAR_SORTS.find((s) => s.key === sort)?.desc ?? false) !== reverse;
  const filtered = searching || filter !== 'all';
  const resetFilters = () => {
    setCigaresQuery('');
    setFilter('all');
  };

  const chips = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -gutter, flexGrow: 0 }}
      contentContainerStyle={[styles.chipRow, { paddingHorizontal: gutter }]}>
      {sortOpen ? (
        <>
          {CIGAR_SORTS.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              selected={sort === s.key}
              onPress={() => {
                setSort(s.key);
                setReverse(false);
                setSortOpen(false);
              }}
            />
          ))}
          <Chip label={desc ? 'Décroissant' : 'Croissant'} icon={desc ? 'arrow-down' : 'arrow-up'} onPress={() => setReverse((r) => !r)} />
        </>
      ) : (
        <>
          <Chip label="Humidors" icon="cube-outline" onPress={() => router.push('/humidor')} />
          <View style={styles.chipSep} />
          <Chip label="Tous" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Stock bas" selected={filter === 'low'} onPress={() => setFilter(filter === 'low' ? 'all' : 'low')} />
          {humidors.map((h) => (
            <Chip key={h.id} label={h.name} selected={filter === h.id} onPress={() => setFilter(filter === h.id ? 'all' : h.id)} />
          ))}
          <Chip label="Prêts" selected={filter === 'ready'} onPress={() => setFilter(filter === 'ready' ? 'all' : 'ready')} />
          <Chip label="Épuisés" selected={filter === 'empty'} onPress={() => setFilter(filter === 'empty' ? 'all' : 'empty')} />
        </>
      )}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen tabs stickyHeaderIndices={[1]} keyboardDismissMode="on-drag" {...screenProps}>
        <View onLayout={onHeadLayout}>{head}</View>

        <StickyBar>
          <View style={styles.searchRow}>
            <SearchField value={query} onChange={setCigaresQuery} placeholder="Marque, saveur…" />
            {alertCount > 0 && (
              <ToolButton
                icon="bell"
                hot
                count={alertCount}
                label={`Alertes de stock, ${alertCount} à traiter`}
                onPress={() => router.push('/alerts')}
              />
            )}
            {hasItems && (
              <ToolButton
                icon="sliders"
                label={sortOpen ? 'Fermer le tri' : 'Trier'}
                on={sortOpen || sorted}
                onPress={() => setSortOpen((o) => !o)}
              />
            )}
          </View>
          {hasItems && chips}
        </StickyBar>

        {searching ? (
          <View>
            {rows.length > 0 ? (
              <>
                <GroupHead title="Dans ma cave" count={rows.length} />
                <CigarList rows={rows} sort={sort} limit={limit} />
              </>
            ) : null}
            {catalog.length > 0 && (
              <>
                <GroupHead
                  title="Catalogue"
                  count={catalog.length}
                  action={catalog.length > catalogShown.length ? 'Tout voir' : undefined}
                  onAction={onExplore}
                />
                <View style={{ marginTop: spacing.lg }}>
                  <CatalogGrid cigars={catalogShown} currency={currency} />
                </View>
              </>
            )}
            {rows.length === 0 && catalog.length === 0 && (
              <View style={{ alignItems: 'center' }}>
                <EmptyState icon="search-outline" title="Aucun résultat" body="Essayez un autre mot." />
                <Button label="Tout afficher" icon="refresh" variant="secondary" onPress={resetFilters} />
              </View>
            )}
          </View>
        ) : !hasItems ? (
          <View style={{ alignItems: 'center' }}>
            <EmptyState
              icon="file-tray-stacked-outline"
              title="Votre cave est vide"
              body="Ajoutez votre premier cigare."
              action="Ajouter un cigare"
              onAction={() => router.push('/item/new')}
            />
            <Button label="Explorer le catalogue" icon="compass-outline" variant="ghost" onPress={onExplore} />
          </View>
        ) : rows.length === 0 ? (
          <View style={{ alignItems: 'center' }}>
            <EmptyState icon="search-outline" title="Aucun résultat" body="Essayez un autre filtre." />
            {filtered && <Button label="Tout afficher" icon="refresh" variant="secondary" onPress={resetFilters} />}
          </View>
        ) : (
          <CigarList rows={rows} sort={sort} limit={limit} />
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 4 },
  chipRow: { gap: spacing.sm, alignItems: 'center' },
  chipSep: { width: StyleSheet.hairlineWidth, height: 20, backgroundColor: 'rgba(255,240,220,0.16)', marginHorizontal: 2 },
});
