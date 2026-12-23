import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StockBadge } from '@/components/stock-badge';
import { Chip, CigarThumb, Stars, T, tap } from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { money, shortDate } from '@/lib/format';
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

export const matchRow = (r: CigarRow, q: string) =>
  !q || `${r.item.brand} ${r.item.line} ${r.item.vitola} ${r.item.country} ${r.item.notes ?? ''}`.toLowerCase().includes(q);

/** Date sort → one group per purchase day ("22 déc. 2026"); other sorts → a single untitled group. */
export function groupRows(rows: CigarRow[], sort: CigarSort): { title?: string; data: CigarRow[] }[] {
  if (sort !== 'date') return rows.length ? [{ data: rows }] : [];
  const out: { title?: string; data: CigarRow[] }[] = [];
  for (const r of rows) {
    const title = r.stock === 0 ? 'Épuisés' : shortDate(r.date);
    const last = out[out.length - 1];
    if (last && last.title === title) last.data.push(r);
    else out.push({ title, data: [r] });
  }
  return out;
}

/* ---------------- Stock mutations (built on existing store actions) ---------------- */

export function useStockActions() {
  const updateLot = useStore((s) => s.updateLot);
  const addLot = useStore((s) => s.addLot);
  /** Remove one cigar from the oldest non-empty lot (same rule as logging a tasting). */
  const decrement = useCallback(
    (item: CollectionItem) => {
      const lot = [...item.lots].sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt)).find((l) => l.quantity > 0);
      if (lot) updateLot(item.id, lot.id, { quantity: lot.quantity - 1 });
    },
    [updateLot],
  );
  /** Add one cigar to the newest lot (or create a lot if there is none). */
  const increment = useCallback(
    (item: CollectionItem) => {
      const lot = [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
      if (lot) updateLot(item.id, lot.id, { quantity: lot.quantity + 1 });
      else addLot(item.id, { quantity: 1, pricePaid: 0, purchasedAt: new Date().toISOString() });
    },
    [updateLot, addLot],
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

/* ---------------- Grouped list ---------------- */

export function CigarList({ rows, sort, limit }: { rows: CigarRow[]; sort: CigarSort; limit: number }) {
  const currency = useStore((s) => s.settings.currency);
  const { decrement, increment } = useStockActions();
  const [consume, setConsume] = useState<CollectionItem | null>(null);
  const groups = groupRows(rows.slice(0, limit), sort);
  return (
    <View style={{ marginTop: spacing.sm }}>
      {groups.map((g, gi) => (
        <View key={g.title ?? gi}>
          {g.title && (
            <View style={styles.groupHead}>
              <T variant="caption">{g.title}</T>
              <T variant="caption">{g.title === 'Épuisés' ? g.data.length : g.data.reduce((n, r) => n + r.stock, 0)}</T>
            </View>
          )}
          <View style={{ gap: spacing.sm }}>
            {g.data.map((r) => (
              <CigarRowCard
                key={r.item.id}
                row={r}
                currency={currency}
                onMinus={setConsume}
                onPlus={increment}
              />
            ))}
          </View>
        </View>
      ))}
      <ConsumeSheet
        item={consume}
        onClose={() => setConsume(null)}
        onConsume={(it) => decrement(it)}
      />
    </View>
  );
}

const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

export const CigarRowCard = memo(function CigarRowCard({
  row,
  currency,
  onMinus,
  onPlus,
}: {
  row: CigarRow;
  currency: Parameters<typeof money>[1];
  onMinus: (item: CollectionItem) => void;
  onPlus: (item: CollectionItem) => void;
}) {
  const { item, cat, stock, unit, myRating, myCount } = row;
  const empty = stock === 0;
  const size = cat ? ` · ${fmtNum(cat.lengthIn)}" x ${cat.ringGauge}` : '';
  const box = cat?.priceBox && cat.boxCount ? ` · Boîte de ${cat.boxCount} : ${money(cat.priceBox, currency)}` : '';
  const open = () => router.push({ pathname: '/item/[id]', params: { id: item.id } });
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${item.brand} ${item.line}, ${stock} en stock`}
      style={({ pressed }) => [styles.row, empty && { opacity: 0.6 }, pressed && { opacity: 0.85 }]}>
      <View style={styles.rowTop}>
        {/* Stock / alert badge pinned to the thumbnail's top-right corner (never over the text column). */}
        <View style={styles.thumbWrap}>
          <CigarThumb shade={item.wrapperShade} photoUri={item.photoUri} height={56} style={styles.thumb} />
          <StockBadge item={item} compact style={styles.thumbBadge} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>
              {item.brand} {item.line}
            </Text>
            {myCount > 0 && (
              <View style={styles.myBadge} accessibilityLabel={`Ma note ${fmtNum(Math.round(myRating * 10) / 10)} sur 5`}>
                <Ionicons name="star" size={10} color={colors.onGold} />
                <Text style={styles.myBadgeText}>{(Math.round(myRating * 10) / 10).toFixed(1).replace('.', ',')}</Text>
              </View>
            )}
          </View>
          <T variant="small" numberOfLines={1}>
            {item.vitola}
            {size}
          </T>
          <Text style={styles.price} numberOfLines={2}>
            {unit ? `${money(unit, currency)} / pièce` : 'Prix non renseigné'}
            {box}
          </Text>
        </View>
        <Pressable
          hitSlop={10}
          onPress={() => {
            tap();
            router.push({ pathname: '/item/[id]', params: { id: item.id, edit: '1' } });
          }}
          accessibilityRole="button"
          accessibilityLabel={`Modifier ${item.brand} ${item.line}`}
          style={styles.pencil}>
          <Ionicons name="pencil" size={15} color={colors.textMuted} />
        </Pressable>
      </View>
      {!!item.notes && (
        <Text style={styles.note} numberOfLines={1}>
          « {item.notes} »
        </Text>
      )}
      <View style={styles.rowBottom}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
          {cat ? (
            <>
              <Stars value={Math.round(cat.rating * 2) / 2} size={12} />
              <T variant="small">({cat.ratingCount})</T>
            </>
          ) : (
            <T variant="small">{row.days} j de repos</T>
          )}
        </View>
        <View style={styles.stepper}>
          <Pressable
            disabled={empty}
            hitSlop={6}
            onPress={() => {
              tap();
              onMinus(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Retirer un ${item.brand}`}
            style={[styles.stepBtn, empty && { opacity: 0.35 }]}>
            <Ionicons name="remove" size={18} color={colors.gold} />
          </Pressable>
          <Text style={styles.count} accessibilityLabel={`${stock} en stock`}>
            {stock}
          </Text>
          <Pressable
            hitSlop={6}
            onPress={() => {
              tap();
              onPlus(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Ajouter un ${item.brand}`}
            style={styles.stepBtn}>
            <Ionicons name="add" size={18} color={colors.gold} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
});

/* ---------------- "Qu'est-ce qui s'est passé ?" sheet ---------------- */

const REASONS = [
  { key: 'smoked', icon: 'flame', label: 'Dégusté', body: 'Retire 1 cigare et propose de noter la dégustation' },
  { key: 'gift', icon: 'gift-outline', label: 'Offert ou partagé', body: 'Retire 1 cigare' },
  { key: 'other', icon: 'ellipsis-horizontal', label: 'Autre', body: 'Abîmé, perdu… retire 1 cigare' },
  { key: 'skip', icon: 'remove-circle-outline', label: 'Ignorer', body: 'Retire simplement 1 cigare' },
] as const;

export function ConsumeSheet({
  item,
  onClose,
  onConsume,
}: {
  item: CollectionItem | null;
  onClose: () => void;
  onConsume: (item: CollectionItem) => void;
}) {
  const insets = useSafeAreaInsets();
  const [smoked, setSmoked] = useState<CollectionItem | null>(null);
  const close = () => {
    setSmoked(null);
    onClose();
  };
  const visible = !!item || !!smoked;
  const target = smoked ?? item;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Fermer" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.grabber} />
        {smoked ? (
          <>
            <T variant="h3" style={{ textAlign: 'center' }}>Bonne dégustation !</T>
            <T variant="small" style={{ textAlign: 'center', marginTop: 4 }}>
              1 {smoked.brand} retiré de votre cave. Notez-la maintenant pour vous en souvenir.
            </T>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tap();
                const id = smoked.id;
                close();
                router.push({ pathname: '/log/new', params: { itemId: id, consumed: '1' } });
              }}
              style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}>
              <Ionicons name="create" size={18} color={colors.onGold} />
              <Text style={styles.primaryText}>Noter la dégustation</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={close} style={styles.secondary}>
              <Text style={styles.secondaryText}>Plus tard</Text>
            </Pressable>
          </>
        ) : (
          <>
            <T variant="h3" style={{ textAlign: 'center' }}>Qu’est-ce qui s’est passé ?</T>
            {target && (
              <T variant="small" style={{ textAlign: 'center', marginTop: 4 }} numberOfLines={2}>
                {target.brand} {target.line}
              </T>
            )}
            <View style={{ marginTop: spacing.lg }}>
              {REASONS.map((r, i) => (
                <Pressable
                  key={r.key}
                  accessibilityRole="button"
                  onPress={() => {
                    if (!item) return;
                    tap();
                    onConsume(item);
                    if (r.key === 'smoked') {
                      setSmoked(item);
                      onClose();
                    } else close();
                  }}
                  style={({ pressed }) => [styles.reason, i < REASONS.length - 1 && styles.reasonBorder, pressed && { opacity: 0.7 }]}>
                  <View style={styles.reasonIcon}>
                    <Ionicons name={r.icon} size={18} color={colors.gold} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.reasonLabel}>{r.label}</Text>
                    <T variant="small">{r.body}</T>
                  </View>
                </Pressable>
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={close} style={styles.secondary}>
              <Text style={styles.secondaryText}>Annuler</Text>
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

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
  row: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: { paddingTop: 8, paddingRight: 8 },
  thumbBadge: { top: 0, right: 0 },
  thumb: { width: 52, borderRadius: radius.sm, borderCurve: 'continuous' },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  price: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.gold },
  myBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  myBadgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.onGold },
  pencil: {
    width: 32,
    height: 32,
    borderRadius: 16, borderCurve: 'continuous',
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
  },
  note: { fontFamily: fonts.body, fontStyle: 'italic', fontSize: 13, color: colors.textMuted },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 3,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surfaceHigh,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  count: { minWidth: 30, textAlign: 'center', fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3, borderCurve: 'continuous',
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.md,
  },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  reasonBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  reasonIcon: {
    width: 38,
    height: 38,
    borderRadius: 19, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  reasonLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 52,
    marginTop: spacing.xl,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  primaryText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onGold },
  secondary: { alignItems: 'center', justifyContent: 'center', height: 48, marginTop: spacing.sm },
  secondaryText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
});
