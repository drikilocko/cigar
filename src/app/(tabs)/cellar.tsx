import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  PageTitle,
  Screen,
  Segmented,
  StickyBar,
  T,
} from '@/components/ui';
import { CigarList, CigarToolbar, buildRows, matchRow, sortRows, type CigarRow, type CigarSort } from '@/components/cellar/cigar-list';
import { useStickyList } from '@/components/cellar/list-tools';
import { QuickReading, staleLabel } from '@/components/cellar/quick-reading';
import { useSnackbar, type Snack } from '@/components/undo-snackbar';
import { alertState, isTriggered, useStockAlerts } from '@/lib/alerts';
import { isInRange, latestReading, stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem, Humidor, HumidorReading } from '@/types';

type Tab = 'cigars' | 'humidors';

export default function Cellar() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'humidors' ? 'humidors' : 'cigars');
  useEffect(() => {
    if (params.tab === 'humidors') setTab('humidors');
    else if (params.tab === 'cigars') setTab('cigars');
  }, [params.tab]);

  const items = useStore((s) => s.items);
  const humidors = useStore((s) => s.humidors);
  const readings = useStore((s) => s.readings);
  const logs = useStore((s) => s.logs);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all'); // all | ready | empty | low | humidor id
  const alertCount = useStockAlerts().triggered.length;
  const [sort, setSort] = useState<CigarSort>('date');
  const [reverse, setReverse] = useState(false);

  // A humidor used as filter may have been deleted meanwhile.
  useEffect(() => {
    if (!['all', 'ready', 'empty', 'low'].includes(filter) && !humidors.some((h) => h.id === filter)) setFilter('all');
  }, [filter, humidors]);

  const allRows = useMemo(() => buildRows(items, logs), [items, logs]);
  const rows = useMemo<CigarRow[]>(() => {
    const q = query.trim().toLowerCase();
    let list = allRows.filter((r) => matchRow(r, q));
    if (filter === 'ready') list = list.filter((r) => r.stock > 0 && r.days >= 30);
    else if (filter === 'empty') list = list.filter((r) => r.stock === 0);
    else if (filter === 'low') list = list.filter((r) => isTriggered(alertState(r.item)));
    else if (filter !== 'all') list = list.filter((r) => r.item.humidorId === filter);
    return sortRows(list, sort, reverse);
  }, [allRows, query, filter, sort, reverse]);

  const resetKey = `${tab}|${query}|${filter}|${sort}|${reverse}`;
  const total = tab === 'cigars' ? rows.length : humidors.length;
  const { limit, screenProps, onHeadLayout } = useStickyList(total, resetKey);

  const changeTab = (k: Tab) => {
    setTab(k);
    // Keep the URL param in sync so a later "/cellar?tab=…" link always re-selects the tab.
    router.setParams({ tab: k });
  };

  const resetFilters = () => {
    setQuery('');
    setFilter('all');
  };

  const showTools = tab === 'cigars' && items.length > 0;
  const snack = useSnackbar({ tabs: true });

  return (
    <View style={{ flex: 1 }}>
    <Screen tabs stickyHeaderIndices={[1]} keyboardDismissMode="on-drag" {...screenProps}>
      <View onLayout={onHeadLayout}>
        <PageTitle
          title="Ma cave"
          right={
            <IconButton
              icon="add"
              tone="gold"
              label={tab === 'cigars' ? 'Ajouter un cigare' : 'Nouvel humidor'}
              onPress={() => router.push(tab === 'cigars' ? '/item/new' : '/humidor/new')}
            />
          }
        />
      </View>

      <StickyBar>
        <Segmented
          options={[
            { key: 'cigars', label: 'Cigares' },
            { key: 'humidors', label: 'Humidors' },
          ]}
          value={tab}
          onChange={changeTab}
        />
        {showTools && (
          <CigarToolbar
            query={query}
            onQuery={setQuery}
            placeholder="Rechercher"
            sort={sort}
            onSort={(k) => {
              setSort(k);
              setReverse(false);
            }}
            reverse={reverse}
            onReverse={() => setReverse((r) => !r)}
            alertCount={alertCount}
            onAlerts={() => router.push('/alerts')}
            below={
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroller}
                contentContainerStyle={styles.chipRow}>
                <Chip label="Tous" selected={filter === 'all'} onPress={() => setFilter('all')} />
                <Chip label="Stock bas" selected={filter === 'low'} onPress={() => setFilter('low')} />
                {humidors.map((h) => (
                  <Chip key={h.id} label={h.name} selected={filter === h.id} onPress={() => setFilter(h.id)} />
                ))}
                <Chip label="Prêts" selected={filter === 'ready'} onPress={() => setFilter('ready')} />
                <Chip label="Épuisés" selected={filter === 'empty'} onPress={() => setFilter('empty')} />
              </ScrollView>
            }
          />
        )}
      </StickyBar>

      {tab === 'cigars' ? (
        <CigarsView
          rows={rows}
          sort={sort}
          limit={limit}
          hasItems={items.length > 0}
          filtered={query.trim().length > 0 || filter !== 'all'}
          onReset={resetFilters}
        />
      ) : (
        <HumidorsView humidors={humidors} readings={readings} items={items} limit={limit} onSnack={snack.show} />
      )}
    </Screen>
    {snack.node}
    </View>
  );
}

/* ---------------- Cigars ---------------- */

function CigarsView({
  rows,
  sort,
  limit,
  hasItems,
  filtered,
  onReset,
}: {
  rows: CigarRow[];
  sort: CigarSort;
  limit: number;
  hasItems: boolean;
  filtered: boolean;
  onReset: () => void;
}) {
  if (!hasItems) {
    return (
      <EmptyState
        icon="file-tray-stacked-outline"
        title="Votre cave est vide"
        body="Ajoutez votre premier cigare."
        action="Ajouter un cigare"
        onAction={() => router.push('/item/new')}
      />
    );
  }
  if (rows.length === 0) {
    return (
      <View style={{ alignItems: 'center' }}>
        <EmptyState icon="search-outline" title="Aucun résultat" body="Essayez un autre filtre." />
        {filtered && <Button label="Tout afficher" icon="refresh" variant="secondary" onPress={onReset} />}
      </View>
    );
  }
  return <CigarList rows={rows} sort={sort} limit={limit} />;
}

/* ---------------- Humidors ---------------- */

type HRow = { h: Humidor; count: number; reading?: HumidorReading; ok: boolean };

function HumidorsView({
  humidors,
  readings,
  items,
  limit,
  onSnack,
}: {
  humidors: Humidor[];
  readings: HumidorReading[];
  items: CollectionItem[];
  limit: number;
  onSnack: (s: Snack) => void;
}) {
  const rows = useMemo<HRow[]>(
    () =>
      humidors.map((h) => {
        const reading = latestReading(readings, h.id);
        const count = items.filter((i) => i.humidorId === h.id).reduce((n, i) => n + stockOf(i), 0);
        return { h, count, reading, ok: isInRange(h, reading) };
      }),
    [humidors, readings, items],
  );

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="cube-outline"
        title="Aucun humidor"
        body="Suivez l’humidité de vos cigares."
        action="Nouvel humidor"
        onAction={() => router.push('/humidor/new')}
      />
    );
  }
  return (
    <View style={styles.grid}>
      {rows.slice(0, limit).map((r) => (
        <HumidorCard key={r.h.id} row={r} onSnack={onSnack} />
      ))}
    </View>
  );
}

const HumidorCard = memo(function HumidorCard({ row, onSnack }: { row: HRow; onSnack: (s: Snack) => void }) {
  const { h, count, reading, ok } = row;
  const [quick, setQuick] = useState(false);
  const tone = !reading ? colors.textFaint : ok ? colors.success : colors.ember;
  const fill = h.capacity > 0 ? Math.min(1, count / h.capacity) : 0;
  const stale = staleLabel(reading);
  // Only a problem is worth words: out of range, stale or never measured. In range = a green dot.
  const warn = !reading ? 'Jamais relevé' : stale ?? (!ok ? 'Hors plage' : undefined);
  return (
    <Card padded={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir ${h.name}${reading ? `, ${reading.humidity} % d’humidité, ${ok ? 'dans la plage' : 'hors plage'}` : ''}`}
        onPress={() => router.push({ pathname: '/humidor/[id]', params: { id: h.id } })}
        style={({ pressed }) => [styles.hBody, pressed && { opacity: 0.85 }]}>
        <View style={styles.hHead}>
          <View style={[styles.dot, { backgroundColor: tone }]} />
          <T variant="h3" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>{h.name}</T>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </View>
        <View style={styles.hMetrics}>
          <Metric icon="water-outline" value={reading ? `${reading.humidity}%` : '—'} label="Humidité" />
          <Metric icon="thermometer-outline" value={reading ? `${reading.temperature}°C` : '—'} label="Température" />
        </View>
        <View style={styles.capacityRow}>
          <View style={styles.capacityTrack}>
            <View style={[styles.capacityFill, { width: `${fill * 100}%` }]} />
          </View>
          <Text style={styles.capacityText} accessibilityLabel={`${count} cigares sur ${h.capacity}`}>
            {count}/{h.capacity}
          </Text>
        </View>
      </Pressable>
      <View style={styles.hFoot}>
        {quick ? (
          <QuickReading
            humidor={h}
            onCancel={() => setQuick(false)}
            onSaved={(id, values) => {
              setQuick(false);
              onSnack({
                text: `${h.name} · ${values}`,
                action: id ? { label: 'Annuler', icon: 'undo', onPress: () => useStore.getState().removeReading(id) } : undefined,
              });
            }}
          />
        ) : (
          <View style={styles.hFootRow}>
            <Text style={[styles.hFootText, !!warn && { color: colors.ember }]} numberOfLines={1}>
              {warn ?? ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Relevé rapide pour ${h.name}`}
              hitSlop={6}
              onPress={() => setQuick(true)}
              style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}>
              <Ionicons name="water" size={14} color={colors.gold} />
              <Text style={styles.quickText}>Relevé</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Card>
  );
});

function Metric({ icon, value, label }: { icon: 'water-outline' | 'thermometer-outline'; value: string; label: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }} accessibilityLabel={`${label} ${value}`}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={styles.metricValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chipScroller: { marginHorizontal: -spacing.xl },
  chipRow: { gap: spacing.sm, paddingHorizontal: spacing.xl },
  grid: { gap: spacing.lg, marginTop: spacing.lg },
  hBody: { padding: spacing.xl, paddingBottom: spacing.lg, gap: spacing.lg },
  hHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  hMetrics: { flexDirection: 'row', alignItems: 'center' },
  metricValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.text },
  capacityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  capacityTrack: { flex: 1, height: 3, borderRadius: 2, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  capacityFill: { height: '100%', backgroundColor: colors.gold, borderRadius: 2 },
  capacityText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  hFoot: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  hFootRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hFootText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  quickText: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold },
});
