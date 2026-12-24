import { router } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Glass } from '@/components/ui/glass';
import { tap } from '@/components/ui/primitives';
import { money } from '@/lib/format';
import { stockOf, useStore, valueOf } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Settings } from '@/types';

/* ------------------------------------------------------------------ data */

const DAY = 86_400_000;

/**
 * Portfolio figures for the cave. "Ajouté sur 30 j" = value of the cigars still in stock
 * whose lot was bought in the last 30 days (lot quantity × price paid) — what the user
 * actually put into the cave recently, not a market estimate.
 */
export function useWalletStats() {
  const items = useStore((s) => s.items);
  const humidors = useStore((s) => s.humidors);
  return useMemo(() => {
    const since = Date.now() - 30 * DAY;
    let value = 0;
    let count = 0;
    let refs = 0;
    let added = 0;
    const byId = new Map<string, { value: number; count: number }>();
    for (const i of items) {
      const v = valueOf(i);
      const n = stockOf(i);
      value += v;
      count += n;
      if (n > 0) refs++;
      for (const l of i.lots) if (new Date(l.purchasedAt).getTime() >= since) added += l.quantity * l.pricePaid;
      const k = i.humidorId && humidors.some((h) => h.id === i.humidorId) ? i.humidorId : '';
      const b = byId.get(k) ?? { value: 0, count: 0 };
      b.value += v;
      b.count += n;
      byId.set(k, b);
    }
    const byHumidor = [...byId.entries()]
      .filter(([, b]) => b.count > 0 || b.value > 0)
      .map(([id, b]) => ({ id, name: id ? humidors.find((h) => h.id === id)!.name : 'Sans humidor', ...b }))
      .sort((a, b) => b.value - a.value);
    const top = items
      .map((item) => ({ item, value: valueOf(item), count: stockOf(item) }))
      .filter((r) => r.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
    return { value, count, refs, added, byHumidor, top, empty: items.length === 0 };
  }, [items, humidors]);
}

const shortFmt = new Map<string, Intl.NumberFormat>();
/** Rounded money for tight spots: "344 €", "12,4 k€". */
export function moneyShort(value: number, currency: Settings['currency'] = 'EUR') {
  const big = Math.abs(value) >= 10_000;
  const key = currency + (big ? 'c' : '');
  try {
    let f = shortFmt.get(key);
    if (!f) {
      f = new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency,
        maximumFractionDigits: big ? 1 : 0,
        notation: big ? 'compact' : 'standard',
      });
      shortFmt.set(key, f);
    }
    return f.format(value);
  } catch {
    return `${Math.round(value)} ${currency}`;
  }
}

/** Animated count-up toward `target` (skips the first render: no animation on page load). */
function useCountUp(target: number, ms = 650) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const from = cur.current;
    if (from === target) return;
    let raf = 0;
    const t0 = Date.now();
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      const n = from + (target - from) * (1 - Math.pow(1 - k, 3));
      cur.current = k >= 1 ? target : n;
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/* ------------------------------------------------------------------ pill */

export type WalletVariant = 'full' | 'compact' | 'icon';

type BodyProps = { variant: WalletVariant; value: string; count: number; size: number };

/**
 * Visual body of the pill (no press handling — also used for hidden measuring).
 * Two blocks in one glass capsule: [wallet · value] | [cigar · count].
 */
function PillBody({ variant, value, count, size }: BodyProps) {
  if (variant === 'icon')
    return (
      <View style={[styles.iconOnly, { width: size, height: size, borderRadius: size / 2 }]}>
        <Glass radius={size / 2} />
        <View style={styles.layer}>
          <Icon name="wallet" size={size * 0.5} color={colors.gold} fillOpacity={0.24} />
        </View>
      </View>
    );
  const full = variant === 'full';
  const coin = size - 12;
  return (
    <View style={[styles.pill, { height: size, borderRadius: size / 2 }]}>
      <Glass radius={size / 2} />
      <View style={[styles.layer, styles.pillRow]}>
        <View style={styles.block}>
          <View style={[styles.coin, { width: coin, height: coin, borderRadius: coin / 2 }]}>
            <Icon name="wallet" size={Math.round(size * 0.44)} color={colors.gold} fillOpacity={0.26} />
          </View>
          <Text style={[styles.value, !full && { fontSize: 13.5 }]} numberOfLines={1}>{value}</Text>
        </View>
        <View style={[styles.split, { height: size - 18 }]} />
        <View style={[styles.block, { gap: 5 }]}>
          <Icon name="cigar" size={full ? 17 : 15} color={colors.gold} fillOpacity={0.3} />
          <Text style={[styles.count, !full && { fontSize: 12.5 }]} numberOfLines={1}>{count}</Text>
        </View>
      </View>
    </View>
  );
}

/** Off-screen, zero-size measuring box: reports the natural (single-line) width of its child. */
export function Measure({ children, onWidth }: { children: ReactNode; onWidth: (w: number) => void }) {
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.measureClip}>
      <View style={styles.measureWide}>
        <View onLayout={(e) => onWidth(Math.ceil(e.nativeEvent.layout.width))}>{children}</View>
      </View>
    </View>
  );
}

/* ---- dock: on phone tab screens the pill lives above the glass tab bar, always visible ---- */

/** True inside the phone tabs layout, which mounts <WalletDock /> (headers then skip the pill). */
export const WalletDockContext = createContext(false);

/** Money/count change flash: "+12,40 €" / "−1 cig." under the pill, only during an operation. */
export function WalletDelta({ value, count, style }: { value: number; count: number; style?: object }) {
  const currency = useStore((s) => s.settings.currency);
  const prev = useRef({ value, count });
  const [delta, setDelta] = useState<{ text: string; up: boolean; key: number } | null>(null);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const p = prev.current;
    prev.current = { value, count };
    const dv = value - p.value;
    const dc = count - p.count;
    if (Math.abs(dv) < 0.005 && dc === 0) return;
    const up = Math.abs(dv) >= 0.005 ? dv > 0 : dc > 0;
    const text =
      Math.abs(dv) >= 0.005
        ? `${dv > 0 ? '+' : '−'}${money(Math.abs(dv), currency)}`
        : `${dc > 0 ? '+' : '−'}${Math.abs(dc)} cig.`;
    setDelta({ text, up, key: Date.now() });
    a.setValue(0);
    Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(1500),
      Animated.timing(a, { toValue: 2, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]).start(({ finished }) => finished && setDelta(null));
  }, [value, count, currency, a]);
  if (!delta) return null;
  const tone = delta.up ? colors.success : colors.danger;
  return (
    <Animated.View
      pointerEvents="none"
      key={delta.key}
      style={[
        styles.delta,
        { borderColor: tone + '66', backgroundColor: delta.up ? colors.successSoft : colors.dangerSoft },
        {
          opacity: a.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] }),
          transform: [{ translateY: a.interpolate({ inputRange: [0, 1, 2], outputRange: [6, 0, -6] }) }],
        },
        style,
      ]}>
      <Text style={[styles.deltaText, { color: tone }]} numberOfLines={1}>{delta.text}</Text>
    </Animated.View>
  );
}

/** Pressable pill + count-up + delta flash + sheet. */
function LivePill({ variant, size, up = false }: { variant: WalletVariant; size: number; up?: boolean }) {
  const stats = useWalletStats();
  const currency = useStore((s) => s.settings.currency);
  const [open, setOpen] = useState(false);
  const anim = useCountUp(stats.value);
  const animCount = Math.round(useCountUp(stats.count, 500));
  const full = money(stats.value, currency);
  const shown = variant === 'full' ? money(anim, currency) : moneyShort(anim, currency);
  const label = `Portefeuille : ${full}, ${stats.count} cigare${stats.count > 1 ? 's' : ''}`;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={6}
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.press, pressed && styles.pressed]}>
        <PillBody variant={variant} value={shown} count={animCount} size={size} />
      </Pressable>
      <WalletDelta value={stats.value} count={stats.count} style={up ? { bottom: size + 8, alignSelf: 'center', right: undefined } : { top: size + 6 }} />
      <WalletSheet visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}

/**
 * Portfolio pill for page headers: total value of the cave + cigar count. Tap → "Portefeuille"
 * sheet. On a change (add, smoke, remove…) the figures count to the new value and a "+/−"
 * flash shows the difference, then disappears.
 *
 * Pass `budget` (px available in the header) to let it pick the richest variant that fits:
 * full → compact (rounded value) → icon only → hidden. Without a budget it renders `variant`.
 *
 * Inside the phone tabs layout the header only keeps an invisible placeholder: the real pill
 * is drawn by <WalletDock /> at the same spot, fixed, so it stays visible while scrolling.
 */
export function WalletPill({ budget, variant: forced, size = 40 }: { budget?: number; variant?: WalletVariant; size?: number }) {
  const stats = useWalletStats();
  const currency = useStore((s) => s.settings.currency);
  const docked = useContext(WalletDockContext);
  const [wFull, setWFull] = useState(0);
  const [wCompact, setWCompact] = useState(0);

  if (stats.empty || docked) return null;

  const full = money(stats.value, currency);
  const short = moneyShort(stats.value, currency);
  const auto = budget != null;
  let variant: WalletVariant | null = forced ?? 'full';
  if (auto) {
    if (!wFull || !wCompact) variant = null; // still measuring
    else if (wFull <= budget) variant = 'full';
    else if (wCompact <= budget) variant = 'compact';
    else if (size <= budget) variant = 'icon';
    else variant = null;
  }

  return (
    <>
      {auto && (
        <>
          <Measure onWidth={setWFull}>
            <PillBody variant="full" value={full} count={stats.count} size={size} />
          </Measure>
          <Measure onWidth={setWCompact}>
            <PillBody variant="compact" value={short} count={stats.count} size={size} />
          </Measure>
        </>
      )}
      {variant && <LivePill variant={variant} size={size} />}
    </>
  );
}

/**
 * The always-visible pill of the phone tab screens: centred just above the glass tab bar,
 * so it never covers a header or a sticky search bar. Mounted once by the tabs layout.
 */
export function WalletDock({ bottom }: { bottom: number }) {
  const stats = useWalletStats();
  if (stats.empty) return null;
  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom }]}>
      <LivePill variant="full" size={42} up />
    </View>
  );
}

/* ------------------------------------------------------------------ sheet */

/** "Portefeuille" bottom sheet: total, split by humidor, most valuable cigars, recent additions. */
export function WalletSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  if (!visible) return null;
  return <SheetBody onClose={onClose} />;
}

function SheetBody({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const s = useWalletStats();
  const currency = useStore((st) => st.settings.currency);
  // Count up from 0 on open — the signature "portfolio" moment.
  const [target, setTarget] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setTarget(s.value), 60);
    return () => clearTimeout(t);
  }, [s.value]);
  const shown = useCountUp(target, 800);
  const maxH = Math.max(1, ...s.byHumidor.map((h) => h.value));
  const avg = s.count ? s.value / s.count : 0;
  // Small phones: shorter tile captions so nothing is ellipsized.
  const narrow = useWindowDimensions().width < 380;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer le portefeuille" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Glass strong radius={28} />
        <View style={styles.grabber} />
        <View style={styles.head}>
          <View style={styles.headIcon}>
            <Icon name="wallet" size={20} color={colors.gold} fillOpacity={0.3} />
          </View>
          <Text style={styles.title}>Portefeuille</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer" style={styles.close}>
            <Text style={styles.closeX}>×</Text>
          </Pressable>
        </View>

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Text style={styles.caption}>Valeur de la cave</Text>
            <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>{money(shown, currency)}</Text>
            <Text style={styles.heroSub}>
              Prix d’achat des cigares en stock
            </Text>
            {s.added > 0 && (
              <View style={styles.trend}>
                <Text style={styles.trendText}>+{money(s.added, currency)}</Text>
                <Text style={styles.trendHint}>ajoutés sur 30 jours</Text>
              </View>
            )}
          </View>

          <View style={styles.tiles}>
            <Tile label="Cigares" value={String(s.count)} />
            <Tile label={narrow ? 'Réfs' : 'Références'} value={String(s.refs)} />
            <Tile label={narrow ? 'Moyenne' : 'Prix moyen'} value={moneyShort(avg, currency)} />
          </View>

          {s.byHumidor.length > 0 && (
            <View style={{ gap: spacing.md }}>
              <Text style={styles.section}>Par humidor</Text>
              {s.byHumidor.map((h) => {
                const pct = s.value ? Math.round((h.value / s.value) * 100) : 0;
                return (
                  <Pressable
                    key={h.id || 'none'}
                    disabled={!h.id}
                    accessibilityRole={h.id ? 'button' : undefined}
                    accessibilityLabel={`${h.name} : ${money(h.value, currency)}, ${pct} %`}
                    onPress={() => {
                      onClose();
                      router.push(`/humidor/${h.id}`);
                    }}
                    style={({ pressed }) => [{ gap: 6 }, pressed && { opacity: 0.7 }]}>
                    <View style={styles.barHead}>
                      <Text style={styles.barName} numberOfLines={1}>{h.name}</Text>
                      <Text style={styles.barMeta}>{h.count} cig. · {pct} %</Text>
                      <Text style={styles.barValue}>{moneyShort(h.value, currency)}</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.max(3, (h.value / maxH) * 100)}%` }]} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {s.top.length > 0 && (
            <View style={{ gap: 2 }}>
              <Text style={[styles.section, { marginBottom: spacing.sm }]}>Les plus précieux</Text>
              {s.top.map((r, i) => (
                <Pressable
                  key={r.item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.item.brand} ${r.item.line} : ${money(r.value, currency)}`}
                  onPress={() => {
                    tap();
                    onClose();
                    router.push(`/item/${r.item.id}`);
                  }}
                  style={({ pressed }) => [styles.topRow, i < s.top.length - 1 && styles.topBorder, pressed && { opacity: 0.7 }]}>
                  <Text style={styles.rank}>{i + 1}</Text>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.topName} numberOfLines={1}>{r.item.brand}</Text>
                    <Text style={styles.topLine} numberOfLines={1}>
                      {r.item.line} · {r.count} × {moneyShort(r.count ? r.value / r.count : 0, currency)}
                    </Text>
                  </View>
                  <Text style={styles.topValue}>{money(r.value, currency)}</Text>
                  <Icon name="chevron" size={14} color={colors.textFaint} strokeWidth={2} />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ styles */

const brassRim = {
  borderWidth: 1,
  borderColor: 'rgba(230,186,108,0.32)',
};

const styles = StyleSheet.create({
  layer: { position: 'relative', zIndex: 1 },
  press: { flexShrink: 0 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
    paddingRight: 14,
    borderCurve: 'continuous',
    overflow: 'hidden',
    ...brassRim,
  },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  split: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(230,186,108,0.35)' },
  count: { fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 18, color: colors.text, fontVariant: ['tabular-nums'] },
  dock: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 40 },
  delta: {
    position: 'absolute',
    right: 0,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    borderCurve: 'continuous',
    borderWidth: 1,
    justifyContent: 'center',
  },
  deltaText: { fontFamily: fonts.bold, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  coin: {
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(230,186,108,0.16)',
  },
  iconOnly: { borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', ...brassRim },
  value: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 18, color: colors.text, fontVariant: ['tabular-nums'], letterSpacing: -0.2 },
  meta: { fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 13, color: colors.textMuted },
  measureClip: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 },
  measureWide: { position: 'absolute', left: 0, top: 0, width: 4000, flexDirection: 'row', alignItems: 'flex-start' },

  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  headIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 22, color: colors.text },
  close: { width: 34, height: 34, borderRadius: 17, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  closeX: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 22, color: colors.text },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.xl },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(230,186,108,0.07)',
    ...brassRim,
    borderColor: 'rgba(230,186,108,0.22)',
  },
  caption: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.textFaint },
  big: { fontFamily: fonts.display, fontSize: 42, lineHeight: 50, letterSpacing: -1, color: colors.gold, marginTop: 4, fontVariant: ['tabular-nums'] },
  heroSub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, textAlign: 'center' },
  trend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'baseline',
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.successSoft,
  },
  trendText: { fontFamily: fonts.bold, fontSize: 13, color: colors.success },
  trendHint: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    minWidth: 0,
    padding: spacing.md,
    gap: 4,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(255,240,220,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  tileLabel: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textFaint },
  tileValue: { fontFamily: fonts.bold, fontSize: 19, color: colors.text },
  section: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.textMuted },
  barHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  barName: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 14.5, color: colors.text },
  barMeta: { fontFamily: fonts.medium, fontSize: 12, color: colors.textFaint },
  barValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, minWidth: 54, textAlign: 'right' },
  track: { height: 8, borderRadius: 4, borderCurve: 'continuous', backgroundColor: 'rgba(255,240,220,0.07)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, borderCurve: 'continuous', backgroundColor: colors.gold },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 11 },
  topBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rank: { width: 22, fontFamily: fonts.displaySemi, fontSize: 17, color: colors.gold, textAlign: 'center' },
  topName: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.text },
  topLine: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  topValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, flexShrink: 0 },
});
