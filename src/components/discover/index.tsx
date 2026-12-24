import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Children, createContext, memo, useContext, useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { CigarCard, starTag } from '@/components/cigar-card';
import { ConsumeSheet } from '@/components/cellar/consume-sheet';
import { openStockIn, quickStockIn } from '@/components/cellar/stock-in-sheet';
import { useGridWidth, useStockActions } from '@/components/cellar/cigar-list';
import { create } from 'zustand';
import { useCatalogCover } from '@/lib/photo-gallery';
import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';

import { Card, Stars, T, tap, type IconName } from '@/components/ui';
import { FavButton } from '@/components/fav-button';
import { browseParams, type BrowseParams } from '@/data/browse';
import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import { rememberCigar } from '@/lib/prefs';
import { stockOf, useStore } from '@/store';
import { money } from '@/lib/format';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CatalogCigar, CollectionItem, Settings, Strength } from '@/types';
import { STRENGTHS } from '@/types';

import { CompareCheck, useComparePick } from './compare';

/**
 * Open a catalog cigar page and record it in « Vus récemment ».
 * `replace`: swap the current page (cigar → similar cigar) so Back never has to unwind a chain.
 */
export function openCigar(id: string, { replace = false }: { replace?: boolean } = {}) {
  // Recorded once the detail page covers the list: inserting the « Vus récemment » rail right
  // away re-laid the list out under the card's morph (visible jump behind the opening page).
  setTimeout(() => rememberCigar(id), 900);
  const to = { pathname: '/cigar/[id]', params: { id } } as const;
  if (replace) router.replace(to);
  else router.push(to);
}

/** Back handler that never dead-ends on a direct URL load. */
export const backOr = (fallback: string) => () => (router.canGoBack() ? router.back() : router.replace(fallback as never));

/**
 * Show catalogue results with filters / search / sort pre-applied, from any screen.
 * Pushes the /browse results page: Back returns where you were, and the Découvrir tab
 * keeps its own search untouched.
 */
export const browse = (p: BrowseParams) => {
  const { n: _nonce, ...params } = browseParams(p);
  router.push({ pathname: '/browse', params });
};

/**
 * Compact pill for sticky filter bars. `value` shows the picked option in gold; `open`
 * flips the chevron. A trailing "x" clears it in one tap when `onClear` is given.
 */
export function FilterPill({
  label,
  value,
  icon,
  open,
  onPress,
  onClear,
}: {
  label: string;
  value?: string;
  icon?: IconName;
  open?: boolean;
  onPress: () => void;
  onClear?: () => void;
}) {
  const on = !!value;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, expanded: open }}
      accessibilityLabel={value ? `${label} : ${value}` : label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.pill, on && styles.pillOn, open && !on && styles.pillOpen, pressed && { opacity: 0.8 }]}>
      {icon && <Ionicons name={icon} size={14} color={on ? colors.onGold : colors.textMuted} />}
      <Text style={[styles.pillText, on && { color: colors.onGold }]} numberOfLines={1}>
        {value ?? label}
      </Text>
      {on && onClear ? (
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Retirer le filtre ${label}`}
          onPress={(e) => {
            e.stopPropagation?.();
            tap();
            onClear();
          }}>
          <Ionicons name="close" size={15} color={colors.onGold} />
        </Pressable>
      ) : (
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={on ? colors.onGold : colors.textFaint} />
      )}
    </Pressable>
  );
}

/** Page side padding on phones (mirrors the shared PAGE_GUTTER, 14 px). */
export const PHONE_GUTTER = 14;

/** Side gutter of the page (phone vs desktop), for edge-to-edge horizontal rows. */
export function useGutter() {
  return useIsDesktop() ? DESKTOP_GUTTER : PHONE_GUTTER;
}

/** Card width for rails: 150 on small phones, 168 from 360 px, 196 on desktop. */
export function useCardWidth() {
  const { width } = useWindowDimensions();
  const desktop = useIsDesktop();
  return desktop ? 196 : width < 360 ? 150 : 168;
}

/**
 * Edge-to-edge horizontal rail that keeps the page's side padding.
 * On desktop it becomes a wrapping grid (no hidden content behind a horizontal scroll).
 */
export function Rail({ children }: { children: ReactNode }) {
  const desktop = useIsDesktop();
  const g = useGutter();
  if (desktop) return <DesktopRail>{children}</DesktopRail>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -g }}
      contentContainerStyle={{ gap: 10, paddingHorizontal: g }}>
      {children}
    </ScrollView>
  );
}

/** Card width forced by the enclosing desktop rail (cards then fill the row exactly). */
const RailCardWidth = createContext<number | undefined>(undefined);

/** Desktop rail: ONE full row of the same columns as the « Tout voir » grid, edge to edge. */
function DesktopRail({ children }: { children: ReactNode }) {
  const { gap, cols, card, onLayout } = useGridWidth();
  return (
    <RailCardWidth.Provider value={card}>
      <View onLayout={onLayout} style={[styles.grid, { columnGap: gap }]}>
        {Children.toArray(children).slice(0, cols)}
      </View>
    </RailCardWidth.Provider>
  );
}

/** Per-cigar saving when bought by the box, in % (0 when none). */
export function boxDiscount(c: CatalogCigar) {
  if (!c.priceBox || !c.boxCount) return 0;
  const per = c.priceBox / c.boxCount;
  return per < c.priceSingle ? Math.round((1 - per / c.priceSingle) * 100) : 0;
}

/**
 * « − » on a catalogue card opens the same stock-exit sheet as Ma cave. One sheet per screen:
 * <ConsumeHost /> registers itself; without a host the « − » removes one cigar directly.
 */
const useConsume = create<{ item: CollectionItem | null; hosts: number }>(() => ({ item: null, hosts: 0 }));

export function ConsumeHost() {
  const item = useConsume((s) => s.item);
  useEffect(() => {
    useConsume.setState((s) => ({ hosts: s.hosts + 1 }));
    return () => useConsume.setState((s) => ({ hosts: s.hosts - 1, item: null }));
  }, []);
  return <ConsumeSheet item={item} onClose={() => useConsume.setState({ item: null })} />;
}

/**
 * Catalogue card = the SAME card as Ma cave (CigarCard is the single source of truth):
 * heart top-left, stock badge top-right when owned, and bottom-right the same glass control —
 * « − n + » stepper when the cigar is in the cave, « + » (add to cave) otherwise.
 * Long-press starts a comparison (inside a CompareScope).
 */
export const CatalogCard = memo(function CatalogCard({
  cigar,
  currency,
  onPress,
  replace,
  width: forced,
}: {
  cigar: CatalogCigar;
  currency: Settings['currency'];
  onPress?: () => void;
  /** Open with router.replace (similar-cigar rails on a cigar page). */
  replace?: boolean;
  width?: number;
  /** @deprecated Cards show the same controls everywhere; ignored. */
  action?: ReactNode;
}) {
  const auto = useCardWidth();
  const rail = useContext(RailCardWidth);
  const w = forced ?? rail ?? auto;
  const owned = useOwned(cigar.id);
  const stock = owned ? stockOf(owned) : 0;
  const { increment, decrement, quickIncrement } = useStockActions();
  const pick = useComparePick(cigar.id);
  const name = `${cigar.brand} ${cigar.line}`;
  const selecting = !!pick?.on;
  const price = money(cigar.priceSingle, cigar.currency ?? currency);
  const cover = useCatalogCover(cigar.id);
  return (
    <CigarCard
      width={w}
      shade={cigar.wrapperShade}
      photoUri={cover.photoUri}
      image={cover.image}
      title={name}
      subtitle={`${cigar.vitola} · ${cigar.country}`}
      price={price}
      catalogId={cigar.id}
      item={owned}
      tag={starTag(cigar.rating)}
      stock={owned ? stock : undefined}
      onIncrement={owned ? () => increment(owned) : undefined}
      onIncrementLong={owned ? () => quickIncrement(owned) : undefined}
      onDecrement={owned ? () => (useConsume.getState().hosts > 0 ? useConsume.setState({ item: owned }) : decrement(owned)) : undefined}
      // Not in the cave: the same « + » sheet in « Ajouter à ma cave » mode (creates the item); long-press = +1 now.
      onAdd={() => openStockIn({ catalogId: cigar.id })}
      onAddLong={() => quickStockIn({ catalogId: cigar.id })}
      accessibilityRole="link"
      accessibilityLabel={owned ? `${name}, ${price}, ${stock} en stock` : `${name}, ${price}`}
      onPress={selecting ? pick.toggle : onPress ?? (() => openCigar(cigar.id, { replace }))}
      onLongPress={pick && !selecting ? pick.start : undefined}
      // Compare mode only: the check replaces the pill while picking.
      action={selecting ? <CompareCheck picked={pick.picked} disabled={pick.disabled} name={name} onPress={pick.toggle} /> : undefined}
    />
  );
});

/** First collection item for this catalog cigar (prefers one still in stock). */
function useOwned(catalogId: string) {
  return useStore((s) => {
    let first;
    for (const i of s.items) {
      if (i.catalogId !== catalogId) continue;
      if (stockOf(i) > 0) return i;
      first ??= i;
    }
    return first;
  });
}

/** Full-width list row for search results. Long-press starts a comparison (inside a CompareScope). */
export const CatalogRow = memo(function CatalogRow({
  cigar,
  currency,
  right,
}: {
  cigar: CatalogCigar;
  currency: Settings['currency'];
  right?: ReactNode;
}) {
  const pick = useComparePick(cigar.id);
  const selecting = !!pick?.on;
  const name = `${cigar.brand} ${cigar.line}`;
  return (
    <Pressable
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: pick.picked } : undefined}
      onPress={() => {
        if (selecting) return pick.toggle();
        tap();
        openCigar(cigar.id);
      }}
      onLongPress={pick && !selecting ? pick.start : undefined}
      delayLongPress={400}
      style={({ pressed }) => [styles.row, selecting && pick.picked && styles.rowPicked, pressed && styles.rowPressed]}>
      <View style={[styles.rowArt, { backgroundColor: (wrapperColors[cigar.wrapperShade] ?? '#555') + '33' }]}>
        <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.brand} numberOfLines={2}>{cigar.brand}</Text>
        <T variant="small" numberOfLines={2}>{cigar.line} · {cigar.vitola}</T>
        <Stars value={cigar.rating} size={11} />
        <Text style={styles.ratingText} numberOfLines={2}>{cigar.strength} · {cigar.country}</Text>
      </View>
      {selecting ? (
        <View style={{ alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
          <CompareCheck picked={pick.picked} disabled={pick.disabled} name={name} onPress={pick.toggle} />
          <Text style={[styles.price, { marginTop: 0 }]}>{money(cigar.priceSingle, cigar.currency ?? currency)}</Text>
        </View>
      ) : (
        right ?? (
          <View style={{ alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
            <FavButton catalogId={cigar.id} corner={false} size={30} />
            <Text style={[styles.price, { marginTop: 0 }]}>{money(cigar.priceSingle, cigar.currency ?? currency)}</Text>
          </View>
        )
      )}
    </Pressable>
  );
});

/** 5-segment strength bar. */
export function StrengthMeter({ strength, compact: small }: { strength: Strength; compact?: boolean }) {
  const lv = STRENGTHS.indexOf(strength);
  return (
    <View style={{ gap: 6 }} accessibilityLabel={`Force : ${strength}`}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {STRENGTHS.map((s, i) => (
          <View
            key={s}
            style={[
              styles.seg,
              small && { height: 5 },
              { backgroundColor: i <= lv ? (i >= 3 ? colors.ember : colors.gold) : colors.surfaceHigh },
            ]}
          />
        ))}
      </View>
      {!small && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T variant="small" style={{ fontSize: 11 }}>Légère</T>
          <T variant="small" style={{ fontSize: 11 }}>Corsée</T>
        </View>
      )}
    </View>
  );
}

/** Step progress bar for wizards. */
export function StepProgress({ step, total, label }: { step: number; total: number; label?: string }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={[styles.progressSeg, { backgroundColor: i <= step ? colors.gold : colors.surfaceHigh }]} />
        ))}
      </View>
      <T variant="caption">
        Étape {Math.min(step + 1, total)} sur {total}
        {label ? ` · ${label}` : ''}
      </T>
    </View>
  );
}

/** Circular-ish match percentage badge. */
export function MatchBadge({ match }: { match: number }) {
  const tone = match >= 80 ? colors.success : match >= 55 ? colors.gold : colors.textMuted;
  return (
    <View style={[styles.match, { borderColor: tone }]}>
      <Text style={[styles.matchText, { color: tone }]}>{match}%</Text>
    </View>
  );
}

/** Selectable option card (title + description), used by wizards. */
export function OptionCard({
  title,
  body,
  icon,
  selected,
  onPress,
  accent,
}: {
  title: string;
  body: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
  accent?: string;
}) {
  return (
    <Card onPress={onPress} style={[styles.option, selected && styles.optionSelected]}>
      <View style={[styles.optionIcon, { backgroundColor: selected ? colors.gold : colors.goldSoft }]}>
        <Ionicons name={icon} size={22} color={selected ? colors.onGold : accent ?? colors.gold} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label">{title}</T>
        <T variant="small">{body}</T>
      </View>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={24}
        color={selected ? colors.gold : colors.textFaint}
      />
    </Card>
  );
}

export function compact(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} k avis` : `${n} avis`;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pillOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  pillOpen: { borderColor: colors.goldDeep, backgroundColor: colors.goldSoft },
  pillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, maxWidth: 180 },
  brand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  ratingText: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.textMuted, flexShrink: 1 },
  price: { fontFamily: fonts.bold, fontSize: 13, color: colors.gold, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowPicked: { borderColor: colors.gold, backgroundColor: '#241D13' },
  rowPressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  rowArt: { width: 56, height: 56, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  seg: { flex: 1, height: 8, borderRadius: 4 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3 },
  match: { minWidth: 52, height: 30, borderRadius: radius.pill, borderCurve: 'continuous', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  matchText: { fontFamily: fonts.bold, fontSize: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  optionSelected: { borderColor: colors.gold, backgroundColor: '#241D13' },
  optionIcon: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
