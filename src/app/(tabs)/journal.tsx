import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { MONTH_FMT, durationLabel, placeKey } from '@/components/journal/meta';
import { useStickyList } from '@/components/cellar/list-tools';
import {
  Button,
  Chip,
  EmptyState,
  IconButton,
  PageTitle,
  Screen,
  Segmented,
  StickyBar,
  Stars,
  T,
  tap,
} from '@/components/ui';
import { AMBIENCE_IMAGES } from '@/data/editorial-images';
import { dayMonth, relativeDays } from '@/lib/format';
import { fold } from '@/lib/text';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Flavor, SmokeLog } from '@/types';

/** Page side padding on phones (mirrors the shared PAGE_GUTTER) for edge-to-edge chip rows. */
const PAGE_GUTTER = 14;

type Mode = 'timeline' | 'places';
type LogSort = 'recent' | 'best' | 'oldest';
type PlaceSort = 'visits' | 'recent' | 'best';
const LOG_SORTS: { key: LogSort; label: string }[] = [
  { key: 'recent', label: 'Récentes' },
  { key: 'best', label: 'Mieux notées' },
  { key: 'oldest', label: 'Plus anciennes' },
];
const PLACE_SORTS: { key: PlaceSort; label: string }[] = [
  { key: 'visits', label: 'Plus visités' },
  { key: 'recent', label: 'Récents' },
  { key: 'best', label: 'Mieux notés' },
];

type Place = { key: string; label: string; country?: string; logs: SmokeLog[]; last: string; avg: number };

const openLog = (id: string) => router.push({ pathname: '/log/[id]', params: { id } });
const newLog = () => router.push('/log/new');
const smokeAgain = (id: string) => router.push({ pathname: '/log/new', params: { again: id } });

const haystack = (l: SmokeLog) =>
  fold(
    [l.cigarName, l.location?.label, l.location?.city, l.location?.country, l.pairing, l.notes, ...l.flavors]
      .filter(Boolean)
      .join(' '),
  );

/** Journal = memory of every session, by time or by place. */
export default function Journal() {
  const logs = useStore((s) => s.logs);
  const [mode, setMode] = useState<Mode>('timeline');
  const [query, setQuery] = useState('');
  const [flavor, setFlavor] = useState<Flavor | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [logSort, setLogSort] = useState<LogSort>('recent');
  const [placeSort, setPlaceSort] = useState<PlaceSort>('visits');

  const sorted = useMemo(() => [...logs].sort((a, b) => b.smokedAt.localeCompare(a.smokedAt)), [logs]);

  const filtered = useMemo(() => {
    const q = fold(query.trim());
    if (!q && !flavor && !place) return sorted;
    return sorted.filter(
      (l) => (!flavor || l.flavors.includes(flavor)) && (!place || placeKey(l) === place) && (!q || haystack(l).includes(q)),
    );
  }, [sorted, query, flavor, place]);

  const timeline = useMemo(() => {
    if (logSort === 'oldest') return [...filtered].reverse();
    if (logSort === 'best')
      return [...filtered].sort((a, b) => b.overall - a.overall || b.smokedAt.localeCompare(a.smokedAt));
    return filtered;
  }, [filtered, logSort]);

  const allPlaces = useMemo(() => groupPlaces(sorted), [sorted]);
  const places = useMemo<Place[]>(() => {
    const list = groupPlaces(filtered);
    const cmp: Record<PlaceSort, (a: Place, b: Place) => number> = {
      visits: (a, b) => b.logs.length - a.logs.length || b.last.localeCompare(a.last),
      recent: (a, b) => b.last.localeCompare(a.last),
      best: (a, b) => b.avg - a.avg || b.logs.length - a.logs.length,
    };
    return list.sort(cmp[placeSort]);
  }, [filtered, placeSort]);

  const stats = useMemo(() => {
    const rated = logs.filter((l) => l.overall > 0);
    const minutes = logs.reduce((n, l) => n + (l.durationMin ?? 0), 0);
    const counts = new Map<Flavor, number>();
    for (const l of logs) for (const f of l.flavors) counts.set(f, (counts.get(f) ?? 0) + 1);
    return {
      avg: rated.length ? rated.reduce((n, l) => n + l.overall, 0) / rated.length : 0,
      hours: minutes / 60,
      places: allPlaces.length,
      flavors: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [logs, allPlaces.length]);

  const resetKey = `${mode}|${query}|${flavor}|${place}|${logSort}|${placeSort}`;
  const total = mode === 'timeline' ? timeline.length : places.length;
  const { limit, screenProps, onHeadLayout } = useStickyList(total, resetKey, 30);

  const visible = useMemo(() => timeline.slice(0, limit), [timeline, limit]);
  const sections = useMemo(() => {
    if (logSort === 'best') return [{ title: 'Mieux notées', data: visible }];
    const map = new Map<string, SmokeLog[]>();
    for (const l of visible) {
      const k = MONTH_FMT.format(new Date(l.smokedAt));
      const arr = map.get(k);
      if (arr) arr.push(l);
      else map.set(k, [l]);
    }
    return [...map].map(([title, data]) => ({ title: title.charAt(0).toUpperCase() + title.slice(1), data }));
  }, [visible, logSort]);

  const hasLogs = logs.length > 0;
  const isFiltered = query.trim().length > 0 || !!flavor || !!place;
  const resetFilters = () => {
    setQuery('');
    setFlavor(null);
    setPlace(null);
  };
  // A place card opens the timeline of that place (removable chip, like the flavor filter).
  const openPlace = (key: string) => {
    setPlace(key);
    setMode('timeline');
  };

  return (
    <Screen tabs stickyHeaderIndices={hasLogs ? [1] : []} keyboardDismissMode="on-drag" {...screenProps}>
      <View onLayout={onHeadLayout}>
        <PageTitle title="Journal" right={<IconButton icon="add" label="Noter une dégustation" tone="gold" onPress={newLog} />} />
        {hasLogs && (
          <>
            {/* Four figures, no boxes: big numbers carry the page. */}
            <View style={styles.stats}>
              <Image source={AMBIENCE_IMAGES.journal} style={[StyleSheet.absoluteFill, styles.statsImage]} contentFit="cover" transition={200} />
              <LinearGradient
                colors={['rgba(8,6,4,0.55)', 'rgba(8,6,4,0.82)']}
                style={StyleSheet.absoluteFill}
              />
              <Figure value={String(logs.length)} label={logs.length > 1 ? 'séances' : 'séance'} />
              <Figure value={stats.avg ? stats.avg.toFixed(1).replace('.', ',') : '—'} label="note moy." />
              <Figure value={stats.hours >= 1 ? `${Math.round(stats.hours)} h` : `${Math.round(stats.hours * 60)} min`} label="fumées" />
              <Figure value={String(stats.places)} label={stats.places > 1 ? 'lieux' : 'lieu'} />
            </View>

            {stats.flavors.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[styles.chipScroller, { marginTop: spacing.xxl }]}
                contentContainerStyle={styles.chipRow}>
                {stats.flavors.map(([f]) => (
                  <Chip
                    key={f}
                    label={f}
                    selected={flavor === f}
                    onPress={() => setFlavor((cur) => (cur === f ? null : f))}
                  />
                ))}
              </ScrollView>
            )}
            <View style={{ height: spacing.lg }} />
          </>
        )}
      </View>

      {hasLogs ? (
        <StickyBar>
          <Segmented
            options={[
              { key: 'timeline', label: 'Chronologie' },
              { key: 'places', label: 'Lieux' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <View style={styles.searchRow}>
            <View style={styles.search}>
              <Ionicons name="search" size={17} color={colors.textFaint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Rechercher"
                placeholderTextColor={colors.textFaint}
                selectionColor={colors.gold}
                style={styles.searchInput}
                returnKeyType="search"
                accessibilityLabel="Rechercher dans le journal (cigare, lieu, accord, note)"
              />
              {query.length > 0 && (
                <Pressable hitSlop={8} onPress={() => setQuery('')} accessibilityLabel="Effacer la recherche">
                  <Ionicons name="close-circle" size={18} color={colors.textFaint} />
                </Pressable>
              )}
            </View>
            {/* One sort button that cycles: fewer chips, same choices. */}
            {mode === 'timeline' ? (
              <SortCycle options={LOG_SORTS} value={logSort} onChange={setLogSort} />
            ) : (
              <SortCycle options={PLACE_SORTS} value={placeSort} onChange={setPlaceSort} />
            )}
          </View>
          {(place || flavor) && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroller} contentContainerStyle={styles.chipRow}>
              {place && <Chip icon="close" label={place} selected onPress={() => setPlace(null)} />}
              {flavor && <Chip icon="close" label={flavor} selected onPress={() => setFlavor(null)} />}
            </ScrollView>
          )}
        </StickyBar>
      ) : (
        <EmptyState
          icon="book-outline"
          title="Votre journal commence ici"
          body="Gardez une trace des saveurs, des lieux et des instants partagés."
          action="Noter une dégustation"
          onAction={newLog}
        />
      )}

      {hasLogs &&
        (total === 0 && isFiltered ? (
          <View style={{ alignItems: 'center' }}>
            <EmptyState icon="search-outline" title="Aucun résultat" body="Aucune dégustation ne correspond à cette recherche." />
            <Button label="Tout afficher" icon="refresh" variant="secondary" onPress={resetFilters} />
          </View>
        ) : mode === 'timeline' ? (
          <View>
            {sections.map((section) => (
              <View key={section.title}>
                <View style={styles.sectionHead}>
                  <T variant="caption">{section.title}</T>
                </View>
                {section.data.map((l) => (
                  <LogRow key={l.id} log={l} />
                ))}
              </View>
            ))}
          </View>
        ) : places.length === 0 ? (
          <EmptyState
            icon="location-outline"
            title="Aucun lieu pour l'instant"
            body="Activez « Enregistrer le lieu » dans les Réglages : chaque nouvelle dégustation sera localisée."
            action="Ouvrir les Réglages"
            onAction={() => router.push('/settings')}
          />
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {places.slice(0, limit).map((p) => (
              <PlaceCard key={p.key} place={p} onOpen={openPlace} />
            ))}
          </View>
        ))}
    </Screen>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.figureLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function SortCycle<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const i = Math.max(0, options.findIndex((o) => o.key === value));
  const next = options[(i + 1) % options.length];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tri : ${options[i].label}. Toucher pour : ${next.label}`}
      onPress={() => {
        tap();
        onChange(next.key);
      }}
      style={({ pressed }) => [styles.sortBtn, pressed && { opacity: 0.7 }]}>
      <Ionicons name="swap-vertical" size={15} color={colors.textMuted} />
      <Text style={styles.sortText} numberOfLines={1}>{options[i].label}</Text>
    </Pressable>
  );
}

function groupPlaces(list: SmokeLog[]): Place[] {
  const map = new Map<string, SmokeLog[]>();
  for (const l of list) {
    const k = placeKey(l);
    if (!k) continue;
    const arr = map.get(k);
    if (arr) arr.push(l);
    else map.set(k, [l]);
  }
  return [...map].map(([key, ls]) => {
    const rated = ls.filter((l) => l.overall > 0);
    return {
      key,
      label: key,
      country: ls[0].location?.country,
      logs: ls,
      last: ls[0].smokedAt,
      avg: rated.length ? rated.reduce((n, l) => n + l.overall, 0) / rated.length : 0,
    };
  });
}

const LogRow = memo(function LogRow({ log }: { log: SmokeLog }) {
  const d = dayMonth(log.smokedAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${log.cigarName}, ${log.overall} sur 5`}
      onPress={() => {
        tap();
        openLog(log.id);
      }}
      style={({ pressed }) => [styles.logRow, pressed && { opacity: 0.75 }]}>
      <View style={styles.date}>
        <Text style={styles.dateDay}>{d.day}</Text>
        <Text style={styles.dateMonth}>{d.month}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={styles.logTitle} numberOfLines={2}>{log.cigarName}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 }}>
          <Stars value={log.overall} size={13} />
          {!!log.durationMin && <T variant="small">· {durationLabel(log.durationMin)}</T>}
        </View>
        {log.location && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="location" size={12} color={colors.gold} />
            <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
              {log.location.label ?? log.location.city}
            </T>
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Refumer ${log.cigarName}`}
        hitSlop={8}
        onPress={() => {
          tap();
          smokeAgain(log.id);
        }}
        style={({ pressed }) => [styles.again, pressed && { opacity: 0.6 }]}>
        <Ionicons name="repeat" size={18} color={colors.gold} />
      </Pressable>
    </Pressable>
  );
});

const PlaceCard = memo(function PlaceCard({ place, onOpen }: { place: Place; onOpen: (key: string) => void }) {
  const open = () => {
    tap();
    onOpen(place.key);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${place.logs.length > 1 ? `Voir les ${place.logs.length} dégustations` : 'Voir la dégustation'} à ${place.label}`}
      onPress={open}
      style={({ pressed }) => [styles.placeCard, pressed && { opacity: 0.85 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={styles.pin}>
          <Ionicons name="location" size={18} color={colors.onGold} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.logTitle} numberOfLines={2}>{place.label}</Text>
          {place.avg > 0 && (
            <View style={{ marginTop: 4 }}>
              <Stars value={Math.round(place.avg * 2) / 2} size={12} />
            </View>
          )}
        </View>
        <View style={styles.count}>
          <Text style={styles.countText}>{place.logs.length}</Text>
        </View>
      </View>
      <View style={{ marginTop: spacing.sm }}>
        {place.logs.slice(0, 3).map((l) => (
          <Pressable
            key={l.id}
            onPress={() => {
              tap();
              openLog(l.id);
            }}
            style={({ pressed }) => [styles.placeLog, pressed && { opacity: 0.6 }]}>
            <Text style={styles.placeLogName} numberOfLines={2}>{l.cigarName}</Text>
            <T variant="small" numberOfLines={1} style={{ flexShrink: 0 }}>{relativeDays(l.smokedAt)}</T>
            <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
          </Pressable>
        ))}
        {place.logs.length > 3 && (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={open} style={styles.more}>
            <Text style={styles.moreText}>
              Tout voir
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.gold} />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 12,
    flexShrink: 0,
    maxWidth: 170,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  sortText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text, flexShrink: 1 },
  figure: { flex: 1, minWidth: 0, gap: 2 },
  figureValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.6, color: colors.text },
  figureLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  search: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minWidth: 0, height: '100%', color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  chipScroller: { marginHorizontal: -PAGE_GUTTER, flexGrow: 0 },
  chipRow: { gap: spacing.sm, paddingHorizontal: PAGE_GUTTER },
  stats: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statsImage: { opacity: 0.7 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  date: {
    width: 50,
    height: 56,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, color: colors.gold },
  dateMonth: { fontFamily: fonts.semibold, fontSize: 9, letterSpacing: 1, color: colors.goldDeep },
  logTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  placeCard: {
    padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pin: { width: 36, height: 36, borderRadius: 18, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  count: {
    minWidth: 34,
    height: 34,
    borderRadius: 17, borderCurve: 'continuous',
    paddingHorizontal: 8,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },
  placeLog: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  again: {
    width: 36,
    height: 36,
    borderRadius: 18, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingTop: spacing.sm },
  moreText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
  placeLogName: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
});
