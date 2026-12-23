import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Icon } from '@/components/icons';
import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';

import { Card, CigarArt, Stars, T, tap, type IconName } from '@/components/ui';
import { FavButton } from '@/components/fav-button';
import { StockBadge } from '@/components/stock-badge';
import { browseParams, type BrowseParams } from '@/data/browse';
import { stockOf, useStore } from '@/store';
import { money } from '@/lib/format';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CatalogCigar, Settings, Strength } from '@/types';
import { STRENGTHS } from '@/types';

export const openCigar = (id: string) => router.push({ pathname: '/cigar/[id]', params: { id } });

/** Back handler that never dead-ends on a direct URL load. */
export const backOr = (fallback: string) => () => (router.canGoBack() ? router.back() : router.replace(fallback as never));

/** Jump to Découvrir with filters / search / sort pre-applied (from any screen). */
export const browse = (p: BrowseParams) => router.navigate({ pathname: '/discover', params: browseParams(p) });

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

/** Side gutter of the page (phone vs desktop), for edge-to-edge horizontal rows. */
export function useGutter() {
  return useIsDesktop() ? DESKTOP_GUTTER : spacing.xl;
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
  if (desktop) return <View style={styles.grid}>{children}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -g }}
      contentContainerStyle={{ gap: 14, paddingHorizontal: g }}>
      {children}
    </ScrollView>
  );
}

/** Per-cigar saving when bought by the box, in % (0 when none). */
export function boxDiscount(c: CatalogCigar) {
  if (!c.priceBox || !c.boxCount) return 0;
  const per = c.priceBox / c.boxCount;
  return per < c.priceSingle ? Math.round((1 - per / c.priceSingle) * 100) : 0;
}

/**
 * Editorial product card: tall image block (iPhone continuous corners) with heart,
 * stock badge, tag and quick "+" overlays; minimal text underneath, no card box.
 */
export const CatalogCard = memo(function CatalogCard({
  cigar,
  currency,
  onPress,
  width: forced,
}: {
  cigar: CatalogCigar;
  currency: Settings['currency'];
  onPress?: () => void;
  width?: number;
}) {
  const auto = useCardWidth();
  const w = forced ?? auto;
  const h = Math.round(w * 1.25);
  const tint = wrapperColors[cigar.wrapperShade] ?? colors.surfaceHigh;
  const owned = useOwned(cigar.id);
  const off = boxDiscount(cigar);
  const tag = off >= 5 ? `-${off} % boîte` : cigar.rating >= 4.6 ? 'Top noté' : `★ ${cigar.rating.toFixed(1).replace('.', ',')}`;
  const name = `${cigar.brand} ${cigar.line}`;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${name}, ${money(cigar.priceSingle, currency)}`}
      onPress={onPress ?? (() => openCigar(cigar.id))}
      style={({ pressed }) => [{ width: w }, pressed && { opacity: 0.9 }]}>
      <LinearGradient colors={[tint + '26', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.pImg, { height: h }]}>
        <View style={[styles.pShadow, { width: w * 0.62, top: h * 0.6 }]} />
        <View style={styles.pArt}>
          <CigarArt shade={cigar.wrapperShade} width={Math.round(w * 0.85)} />
        </View>
        <FavButton catalogId={cigar.id} size={32} />
        {owned && <StockBadge item={owned} compact />}
        <Text style={styles.pTag}>{tag}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ajouter ${name} à ma cave`}
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation?.();
            e.preventDefault?.();
            tap();
            router.push({ pathname: '/item/new', params: { catalogId: cigar.id } });
          }}
          style={({ pressed }) => [styles.pPlus, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
          <Icon name="plus" size={18} color={colors.text} />
        </Pressable>
      </LinearGradient>
      <View style={styles.pRow}>
        <Text style={styles.pName} numberOfLines={2}>{name}</Text>
        {off >= 5 ? (
          <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
            <Text style={styles.pOld}>{money(cigar.priceSingle, currency)}</Text>
            <Text style={[styles.pPrice, { color: colors.ember }]}>{money(cigar.priceBox! / cigar.boxCount!, currency)}</Text>
          </View>
        ) : (
          <Text style={styles.pPrice}>{money(cigar.priceSingle, currency)}</Text>
        )}
      </View>
      <Text style={styles.pSub} numberOfLines={1}>{cigar.vitola} · {cigar.country}</Text>
    </Pressable>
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

/** Full-width list row for search results. */
export const CatalogRow = memo(function CatalogRow({
  cigar,
  currency,
  right,
}: {
  cigar: CatalogCigar;
  currency: Settings['currency'];
  right?: ReactNode;
}) {
  return (
    <Card style={styles.row} onPress={() => openCigar(cigar.id)}>
      <View style={[styles.rowArt, { backgroundColor: (wrapperColors[cigar.wrapperShade] ?? '#555') + '33' }]}>
        <View style={{ transform: [{ rotate: '-20deg' }] }}>
          <CigarArt shade={cigar.wrapperShade} width={64} />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.brand} numberOfLines={2}>{cigar.brand}</Text>
        <T variant="small" numberOfLines={2}>{cigar.line} · {cigar.vitola}</T>
        <Stars value={cigar.rating} size={11} />
        <Text style={styles.ratingText} numberOfLines={2}>{cigar.strength} · {cigar.country}</Text>
      </View>
      {right ?? (
        <View style={{ alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
          <FavButton catalogId={cigar.id} corner={false} size={30} />
          <Text style={[styles.price, { marginTop: 0 }]}>{money(cigar.priceSingle, currency)}</Text>
        </View>
      )}
    </Card>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  pImg: {
    borderRadius: radius.lg, borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.06)',
  },
  pArt: { transform: [{ rotate: '-28deg' }] },
  pShadow: {
    position: 'absolute',
    height: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)',
    ...(Platform.OS === 'web' ? ({ filter: 'blur(9px)' } as object) : { opacity: 0.5 }),
  },
  pTag: { position: 'absolute', left: 10, bottom: 11, fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.6, color: colors.textMuted },
  pPlus: {
    position: 'absolute',
    right: 4,
    bottom: 2,
    width: 36,
    height: 36,
    borderRadius: 18, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  pName: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 19, color: colors.text },
  pPrice: { fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, color: colors.text, flexShrink: 0 },
  pOld: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 15, color: colors.textFaint, textDecorationLine: 'line-through' },
  pSub: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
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
  pillText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, maxWidth: 180 },
  brand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  ratingText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted, flexShrink: 1 },
  price: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowArt: { width: 56, height: 56, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  seg: { flex: 1, height: 8, borderRadius: 4 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3 },
  match: { minWidth: 52, height: 30, borderRadius: radius.pill, borderCurve: 'continuous', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  matchText: { fontFamily: fonts.bold, fontSize: 13 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  optionSelected: { borderColor: colors.gold, backgroundColor: '#241D13' },
  optionIcon: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
