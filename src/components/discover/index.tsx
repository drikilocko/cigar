import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { CardPlus, CigarCard } from '@/components/cigar-card';
import { cigarImage } from '@/data/cigar-images';
import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';

import { Card, CigarArt, Stars, T, tap, type IconName } from '@/components/ui';
import { FavButton } from '@/components/fav-button';
import { browseParams, type BrowseParams } from '@/data/browse';
import { rememberCigar } from '@/lib/prefs';
import { stockOf, useStore } from '@/store';
import { money } from '@/lib/format';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CatalogCigar, Settings, Strength } from '@/types';
import { STRENGTHS } from '@/types';

import { CompareCheck, useComparePick } from './compare';

/**
 * Open a catalog cigar page and record it in « Vus récemment ».
 * `replace`: swap the current page (cigar → similar cigar) so Back never has to unwind a chain.
 */
export function openCigar(id: string, { replace = false }: { replace?: boolean } = {}) {
  rememberCigar(id);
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
  replace,
  width: forced,
  action,
}: {
  cigar: CatalogCigar;
  currency: Settings['currency'];
  onPress?: () => void;
  /** Open with router.replace (similar-cigar rails on a cigar page). */
  replace?: boolean;
  width?: number;
  /** Replaces the quick « + » overlay (e.g. a remove button on the Envies list). */
  action?: ReactNode;
}) {
  const auto = useCardWidth();
  const w = forced ?? auto;
  const owned = useOwned(cigar.id);
  const pick = useComparePick(cigar.id);
  const tag = cigar.rating >= 4.6 ? 'Top noté' : `★ ${cigar.rating.toFixed(1).replace('.', ',')}`;
  const name = `${cigar.brand} ${cigar.line}`;
  const selecting = !!pick?.on;
  return (
    <CigarCard
      width={w}
      shade={cigar.wrapperShade}
      image={cigarImage(cigar.id)?.src}
      title={name}
      subtitle={`${cigar.vitola} · ${cigar.country}`}
      price={money(cigar.priceSingle, cigar.currency ?? currency)}
      tag={tag}
      catalogId={cigar.id}
      item={owned}
      accessibilityRole="link"
      accessibilityLabel={`${name}, ${money(cigar.priceSingle, cigar.currency ?? currency)}`}
      onPress={selecting ? pick.toggle : onPress ?? (() => openCigar(cigar.id, { replace }))}
      onLongPress={pick && !selecting ? pick.start : undefined}
      action={
        selecting ? (
          <CompareCheck picked={pick.picked} disabled={pick.disabled} name={name} onPress={pick.toggle} />
        ) : (
          action ?? <CardPlus
            label={`Ajouter ${name} à ma cave`}
            onPress={() => router.push({ pathname: '/item/new', params: { catalogId: cigar.id } })}
          />
        )
      }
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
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
