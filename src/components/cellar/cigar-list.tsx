import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { CardStepper, CigarCard } from '@/components/cigar-card';
import { ConsumeSheet, showMoveUndo } from '@/components/cellar/consume-sheet';
import { cigarImage } from '@/data/cigar-images';
import { Chip, T, tap } from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { money, shortDate } from '@/lib/format';
import { DESKTOP_GUTTER, useIsDesktop, useSidebarWidth } from '@/lib/layout';
import { fold } from '@/lib/text';
import { daysResting, stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CatalogCigar, CollectionItem, SmokeLog } from '@/types';

/* ---------------- Data: rows, sorting, grouping ---------------- */

export type CigarSort = 'date' | 'brand' | 'rating' | 'stock' | 'rest' | 'price';
/** `desc` = the natural direction of each sort (what a user expects on first tap). */
export const CIGAR_SORTS: { key: CigarSort; label: string; desc: boolean }[] = [
  { key: 'date', label: 'Date', desc: true },
  { key: 'brand', label: 'Marque', desc: false },
  { key: 'rating', label: 'Ma note', desc: true },
  { key: 'stock', label: 'Stock', desc: false },
  { key: 'rest', label: 'Repos', desc: true },
  { key: 'price', label: 'Prix', desc: true },
];

export type CigarRow = {
  item: CollectionItem;
  cat?: CatalogCigar;
  stock: number;
  days: number;
  /** Latest purchase date (or the date it was added). */
  date: string;
  /** Average price paid per cigar. */
  unit: number;
  myRating: number;
  myCount: number;
};

export function buildRows(items: CollectionItem[], logs: SmokeLog[]): CigarRow[] {
  const now = Date.now();
  const acc = new Map<string, { n: number; sum: number }>();
  for (const l of logs) {
    if (!l.itemId || !l.overall) continue;
    const a = acc.get(l.itemId) ?? { n: 0, sum: 0 };
    a.n += 1;
    a.sum += l.overall;
    acc.set(l.itemId, a);
  }
  return items.map((item) => {
    let date = '';
    let paid = 0;
    let qty = 0;
    for (const l of item.lots) {
      if (l.purchasedAt > date) date = l.purchasedAt;
      paid += l.pricePaid;
      qty += 1;
    }
    if (!date) date = item.createdAt;
    const r = acc.get(item.id);
    return {
      item,
      cat: catalogById(item.catalogId),
      stock: stockOf(item),
      days: daysResting(item, now),
      date,
      unit: qty ? paid / qty : 0,
      myRating: r ? r.sum / r.n : 0,
      myCount: r?.n ?? 0,
    };
  });
}

export function sortRows(rows: CigarRow[], sort: CigarSort, reverse: boolean): CigarRow[] {
  const cmp: Record<CigarSort, (a: CigarRow, b: CigarRow) => number> = {
    date: (a, b) => a.date.localeCompare(b.date) || a.item.createdAt.localeCompare(b.item.createdAt),
    brand: (a, b) => `${a.item.brand} ${a.item.line}`.localeCompare(`${b.item.brand} ${b.item.line}`, 'fr'),
    rating: (a, b) => a.myRating - b.myRating,
    stock: (a, b) => a.stock - b.stock,
    rest: (a, b) => a.days - b.days,
    price: (a, b) => a.unit - b.unit,
  };
  const desc = (CIGAR_SORTS.find((s) => s.key === sort)?.desc ?? false) !== reverse;
  return [...rows].sort((a, b) => {
    // Sold-out cigars always go last.
    if ((a.stock === 0) !== (b.stock === 0)) return a.stock === 0 ? 1 : -1;
    const c = cmp[sort](a, b);
    return desc ? -c : c;
  });
}

/** Accent-insensitive: "padron" finds "Padrón" (nobody types accents on a phone). */
export const matchRow = (r: CigarRow, q: string) =>
  !q || fold(`${r.item.brand} ${r.item.line} ${r.item.vitola} ${r.item.country} ${r.item.notes ?? ''}`).includes(fold(q.trim()));

/**
 * Date sort → one group per purchase day ("22 déc. 2026"); other sorts → one untitled group.
 * `by: 'stock'` (editorial grid): in-stock cigars in one untitled grid (still date-sorted),
 * sold-out ones in a trailing "Épuisés" group — no half-empty one-card rows.
 */
export function groupRows(rows: CigarRow[], sort: CigarSort, by: 'day' | 'stock' = 'day'): { title?: string; data: CigarRow[] }[] {
  if (sort !== 'date') return rows.length ? [{ data: rows }] : [];
  const out: { title?: string; data: CigarRow[] }[] = [];
  for (const r of rows) {
    const title = r.stock === 0 ? 'Épuisés' : by === 'stock' ? undefined : shortDate(r.date);
    const last = out[out.length - 1];
    if (last && last.title === title) last.data.push(r);
    else out.push({ title, data: [r] });
  }
  return out;
}

/* ---------------- Stock mutations (built on existing store actions) ---------------- */

export function useStockActions() {
  const updateLot = useStore((s) => s.updateLot);
  /** Remove one cigar from the oldest non-empty lot (same rule as logging a tasting). */
  const decrement = useCallback(
    (item: CollectionItem) => {
      const lot = [...item.lots].sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt)).find((l) => l.quantity > 0);
      if (lot) updateLot(item.id, lot.id, { quantity: lot.quantity - 1 });
    },
    [updateLot],
  );
  const restockOne = useStore((s) => s.restockOne);
  /** "+" = a real purchase of 1: new lot dated today at the last unit price, recorded as a "+1" move (5 s undo). */
  const increment = useCallback(
    (item: CollectionItem) => {
      const moveId = restockOne(item.id);
      if (moveId) showMoveUndo(moveId, `+1 · ${item.brand} ${item.line} ajouté au stock`);
    },
    [restockOne],
  );
  return { decrement, increment };
}

/* ---------------- Toolbar (search + sort + direction) for a StickyBar ---------------- */

export function CigarToolbar({
  query,
  onQuery,
  placeholder,
  sort,
  onSort,
  reverse,
  onReverse,
  below,
  alertCount,
  onAlerts,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  sort: CigarSort;
  onSort: (s: CigarSort) => void;
  reverse: boolean;
  onReverse: () => void;
  /** Row shown under the toolbar when the sort menu is closed (e.g. filter chips). */
  below?: React.ReactNode;
  /** Stock alerts bell (shown when onAlerts is set): number of triggered alerts in the ember bubble. */
  alertCount?: number;
  onAlerts?: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Small phones: the sort button becomes icon-only so the search field keeps a usable width.
  const iconOnly = useWindowDimensions().width < 380 && !!onAlerts;
  const current = CIGAR_SORTS.find((s) => s.key === sort)!;
  const desc = current.desc !== reverse;
  return (
    <>
      <View style={styles.toolsRow}>
        <View style={styles.search}>
          <Ionicons name="search" size={17} color={colors.textFaint} />
          <TextInput
            value={query}
            onChangeText={onQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.textFaint}
            selectionColor={colors.gold}
            style={styles.searchInput}
            returnKeyType="search"
            accessibilityLabel={placeholder}
          />
          {query.length > 0 && (
            <Pressable hitSlop={8} onPress={() => onQuery('')} accessibilityLabel="Effacer la recherche">
              <Ionicons name="close-circle" size={18} color={colors.textFaint} />
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => {
            tap();
            setOpen((o) => !o);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Trier : ${current.label}`}
          style={[styles.sortBtn, iconOnly && styles.sortBtnIcon, open && styles.sortBtnOpen]}>
          <Ionicons name="swap-vertical" size={15} color={open ? colors.onGold : colors.gold} />
          {!iconOnly && (
            <Text style={[styles.sortText, open && { color: colors.onGold }]} numberOfLines={1}>
              {current.label}
            </Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            tap();
            onReverse();
          }}
          accessibilityRole="button"
          accessibilityLabel={desc ? 'Ordre décroissant, inverser' : 'Ordre croissant, inverser'}
          style={styles.dirBtn}>
          <Ionicons name={desc ? 'arrow-down' : 'arrow-up'} size={16} color={colors.gold} />
        </Pressable>
        {onAlerts && (
          <Pressable
            onPress={() => {
              tap();
              onAlerts();
            }}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={alertCount ? `Alertes de stock, ${alertCount} à traiter` : 'Alertes de stock'}
            style={styles.dirBtn}>
            <Ionicons name={alertCount ? 'notifications' : 'notifications-outline'} size={17} color={alertCount ? colors.ember : colors.gold} />
            {!!alertCount && (
              <View style={styles.bellBubble}>
                <Text style={styles.bellBubbleText}>{alertCount > 9 ? '9+' : alertCount}</Text>
              </View>
            )}
          </Pressable>
        )}
      </View>
      {open ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroller} contentContainerStyle={styles.chipRow}>
          {CIGAR_SORTS.map((s) => (
            <Chip
              key={s.key}
              label={s.label}
              selected={sort === s.key}
              onPress={() => {
                onSort(s.key);
                setOpen(false);
              }}
            />
          ))}
        </ScrollView>
      ) : (
        below
      )}
    </>
  );
}

/* ---------------- Editorial grid ---------------- */

const GAP_PHONE = 14;
const GAP_DESKTOP = 18;
const DESKTOP_CARD = 200;

/** Columns + card width for a container width (2 on phones, ~200 px auto-fill on desktop). */
export function gridLayout(containerWidth: number, desktop: boolean) {
  const gap = desktop ? GAP_DESKTOP : GAP_PHONE;
  const cols = desktop ? Math.max(2, Math.floor((containerWidth + gap) / (DESKTOP_CARD + gap))) : 2;
  return { gap, cols, card: Math.max(100, Math.floor((containerWidth - gap * (cols - 1)) / cols)) };
}

/** Measured width of a grid container (estimated from the window before the first layout). */
export function useGridWidth() {
  const { width } = useWindowDimensions();
  const desktop = useIsDesktop();
  const sidebarW = useSidebarWidth();
  const [measured, setMeasured] = useState(0);
  const estimate = desktop ? Math.min(width - sidebarW - DESKTOP_GUTTER * 2, 1200) : Math.min(width, 720) - spacing.xl * 2;
  const w = measured || estimate;
  return {
    ...gridLayout(w, desktop),
    onLayout: (e: LayoutChangeEvent) => {
      const v = Math.floor(e.nativeEvent.layout.width);
      if (v > 0 && v !== measured) setMeasured(v);
    },
  };
}

export function CigarList({ rows, sort, limit }: { rows: CigarRow[]; sort: CigarSort; limit: number }) {
  const currency = useStore((s) => s.settings.currency);
  const { increment } = useStockActions();
  const [consume, setConsume] = useState<CollectionItem | null>(null);
  const { gap, card, onLayout } = useGridWidth();
  const groups = groupRows(rows.slice(0, limit), sort, 'stock');
  return (
    <View style={{ marginTop: spacing.sm }} onLayout={onLayout}>
      {groups.map((g, gi) => (
        <View key={g.title ?? gi}>
          {g.title && (
            <View style={styles.groupHead}>
              <T variant="caption">{g.title}</T>
              <T variant="caption">{g.title === 'Épuisés' ? g.data.length : g.data.reduce((n, r) => n + r.stock, 0)}</T>
            </View>
          )}
          <View style={[styles.grid, { columnGap: gap }, !g.title && { marginTop: spacing.md }]}>
            {g.data.map((r) => (
              <CigarRowCard key={r.item.id} row={r} width={card} currency={currency} onMinus={setConsume} onPlus={increment} />
            ))}
          </View>
        </View>
      ))}
      <ConsumeSheet item={consume} onClose={() => setConsume(null)} />
    </View>
  );
}


/** Cave card: editorial CigarCard with my rating / resting tag, stock stepper and edit pencil. */
export const CigarRowCard = memo(function CigarRowCard({
  row,
  width,
  currency,
  onMinus,
  onPlus,
}: {
  row: CigarRow;
  width: number;
  currency: Parameters<typeof money>[1];
  onMinus: (item: CollectionItem) => void;
  onPlus: (item: CollectionItem) => void;
}) {
  const { item, stock, unit, myRating, myCount, days } = row;
  const name = `${item.brand} ${item.line}`;
  const edit = () => {
    tap();
    router.push({ pathname: '/item/[id]', params: { id: item.id, edit: '1' } });
  };
  return (
    <CigarCard
      width={width}
      shade={item.wrapperShade}
      photoUri={item.photoUri}
      image={cigarImage(item.catalogId)?.src}
      title={name}
      subtitle={[item.vitola, item.country].filter(Boolean).join(' · ')}
      price={unit ? money(unit, currency) : undefined}
      tag={myCount > 0 ? `★ ${(Math.round(myRating * 10) / 10).toFixed(1).replace('.', ',')}` : `${days} j de repos`}
      catalogId={item.catalogId}
      item={item}
      dim={stock === 0}
      wideAction
      accessibilityLabel={`${name}, ${stock} en stock`}
      onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
      onLongPress={edit}
      action={<CardStepper count={stock} name={item.brand} onMinus={() => onMinus(item)} onPlus={() => onPlus(item)} />}
      subRight={
        <Pressable
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation?.();
            e.preventDefault?.();
            edit();
          }}
          accessibilityRole="button"
          accessibilityLabel={`Modifier ${name}`}
          style={({ pressed }) => [styles.pencil, pressed && { opacity: 0.7 }]}>
          <Ionicons name="pencil" size={12} color={colors.textMuted} />
        </Pressable>
      }
    />
  );
});

/* ---------------- Stock exit sheet (moved to consume-sheet.tsx) ---------------- */

export { ConsumeSheet } from './consume-sheet';

const styles = StyleSheet.create({
  // paddingRight leaves room for the alert bubble that overhangs the bell's corner.
  toolsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: 4 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, minWidth: 0, height: '100%', color: colors.text, fontFamily: fonts.body, fontSize: 15 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 36,
    maxWidth: 120,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  sortBtnOpen: { backgroundColor: colors.gold },
  sortBtnIcon: { width: 36, paddingHorizontal: 0, justifyContent: 'center' },
  bellBubble: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9, borderCurve: 'continuous',
    backgroundColor: colors.ember,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBubbleText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, color: '#fff' },
  sortText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold, flexShrink: 1 },
  dirBtn: {
    width: 36,
    height: 36,
    borderRadius: 18, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  chipScroller: { marginHorizontal: -spacing.xl },
  chipRow: { gap: spacing.sm, paddingHorizontal: spacing.xl },
  groupHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 22 },
  pencil: {
    width: 24,
    height: 24,
    borderRadius: 12, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    flexShrink: 0,
  },
});
