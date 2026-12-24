import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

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
import { QuickReading, readingAgeDays, staleLabel } from '@/components/cellar/quick-reading';
import { useSnackbar, type Snack } from '@/components/undo-snackbar';
import { alertState, isTriggered, useStockAlerts } from '@/lib/alerts';
import { money } from '@/lib/format';
import { isInRange, latestReading, stockOf, useStore, valueOf } from '@/store';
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
  const currency = useStore((s) => s.settings.currency);

  const narrow = useWindowDimensions().width < 400;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all'); // all | ready | empty | low | humidor id
  const alertCount = useStockAlerts().triggered.length;
  const [sort, setSort] = useState<CigarSort>('date');
  const [reverse, setReverse] = useState(false);

  // A humidor used as filter may have been deleted meanwhile.
  useEffect(() => {
    if (!['all', 'ready', 'empty', 'low'].includes(filter) && !humidors.some((h) => h.id === filter)) setFilter('all');
  }, [filter, humidors]);

  const summary = useMemo(() => {
    let count = 0;
    let value = 0;
    for (const i of items) {
      count += stockOf(i);
      value += valueOf(i);
    }
    return { count, value };
  }, [items]);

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
          subtitle={`${summary.count} cigare${summary.count > 1 ? 's' : ''} · ${money(summary.value, currency)}`}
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
            { key: 'cigars', label: `Cigares${items.length ? ` · ${summary.count}` : ''}` },
            { key: 'humidors', label: `Humidors${humidors.length ? ` · ${humidors.length}` : ''}` },
          ]}
          value={tab}
          onChange={changeTab}
        />
        {showTools && (
          <CigarToolbar
            query={query}
            onQuery={setQuery}
            placeholder={narrow ? 'Rechercher' : 'Rechercher dans ma cave'}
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
                <Chip
                  icon="notifications-outline"
                  label={alertCount ? `Stock bas · ${alertCount}` : 'Stock bas'}
                  selected={filter === 'low'}
                  onPress={() => setFilter('low')}
                />
                {humidors.map((h) => (
                  <Chip key={h.id} icon="cube-outline" label={h.name} selected={filter === h.id} onPress={() => setFilter(h.id)} />
                ))}
                <Chip icon="time-outline" label="Prêts (30 j+)" selected={filter === 'ready'} onPress={() => setFilter('ready')} />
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
        body="Ajoutez vos cigares pour suivre leur stock, leur temps de repos et leur valeur."
        action="Ajouter un cigare"
        onAction={() => router.push('/item/new')}
      />
    );
  }
  if (rows.length === 0) {
    return (
      <View style={{ alignItems: 'center' }}>
        <EmptyState icon="search-outline" title="Aucun résultat" body="Aucun cigare ne correspond à cette recherche ou ce filtre." />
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
        body="Créez un humidor pour suivre l'humidité, la température et ranger vos cigares."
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
      <Button label="Nouvel humidor" icon="add" variant="secondary" onPress={() => router.push('/humidor/new')} />
    </View>
  );
}

const HumidorCard = memo(function HumidorCard({ row, onSnack }: { row: HRow; onSnack: (s: Snack) => void }) {
  const { h, count, reading, ok } = row;
  const [quick, setQuick] = useState(false);
  const status = !reading
    ? { label: 'Aucun relevé', fg: colors.textMuted, bg: colors.surfaceHigh }
    : ok
      ? { label: 'Dans la plage', fg: colors.success, bg: colors.successSoft }
      : { label: 'Hors plage', fg: colors.ember, bg: colors.emberSoft };
  const fill = h.capacity > 0 ? Math.min(1, count / h.capacity) : 0;
  // Narrow phones: the status pill moves under the name so the name keeps the full width.
  const stacked = useWindowDimensions().width < 400;
  const stale = staleLabel(reading);
  const age = readingAgeDays(reading);
  const pill = (
    <View style={[styles.status, { backgroundColor: status.bg }, stacked && { alignSelf: 'flex-start', marginTop: 6 }]}>
      <Text style={[styles.statusText, { color: status.fg }]} numberOfLines={1}>{status.label}</Text>
    </View>
  );
  return (
    <Card padded={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir ${h.name}`}
        onPress={() => router.push({ pathname: '/humidor/[id]', params: { id: h.id } })}
        style={({ pressed }) => [styles.hBody, pressed && { opacity: 0.85 }]}>
        <View style={styles.hHead}>
          <View style={styles.hIcon}>
            <Ionicons name="cube" size={20} color={colors.gold} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="h3" numberOfLines={2}>{h.name}</T>
            <T variant="small">
              {h.kind} · {count}/{h.capacity} cigares
            </T>
            {stacked && pill}
          </View>
          {!stacked && pill}
        </View>
        <View style={styles.capacityTrack}>
          <View style={[styles.capacityFill, { width: `${fill * 100}%` }]} />
        </View>
        <View style={styles.hMetrics}>
          <Metric icon="water-outline" value={reading ? `${reading.humidity}%` : '—'} label="Humidité" />
          <Metric icon="thermometer-outline" value={reading ? `${reading.temperature}°C` : '—'} label="Température" />
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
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
            <Ionicons name="time-outline" size={15} color={stale || !reading ? colors.ember : colors.textFaint} />
            <Text style={[styles.hFootText, (stale || !reading) && { color: colors.ember }]} numberOfLines={1}>
              {!reading ? 'Jamais relevé' : stale ?? (age === 0 ? 'Relevé aujourd’hui' : 'Relevé hier')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Relevé rapide pour ${h.name}`}
              hitSlop={6}
              onPress={() => setQuick(true)}
              style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}>
              <Ionicons name="water" size={14} color={colors.onGold} />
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
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name={icon} size={20} color={colors.gold} />
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text style={styles.metricValue} numberOfLines={1}>{value}</Text>
        <T variant="small" numberOfLines={1}>{label}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chipScroller: { marginHorizontal: -spacing.xl },
  chipRow: { gap: spacing.sm, paddingHorizontal: spacing.xl },
  grid: { gap: spacing.md, marginTop: spacing.md },
  hBody: { padding: spacing.lg, paddingBottom: spacing.md },
  hFoot: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  hFootRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hFootText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  quickText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onGold },
  hHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hIcon: { width: 42, height: 42, borderRadius: 21, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  status: { borderRadius: radius.pill, borderCurve: 'continuous', paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontFamily: fonts.semibold, fontSize: 10.5 },
  capacityTrack: { height: 4, borderRadius: 2, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, marginTop: spacing.md, overflow: 'hidden' },
  capacityFill: { height: '100%', backgroundColor: colors.gold, borderRadius: 2 },
  hMetrics: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  metricValue: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
});
