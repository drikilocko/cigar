import { Ionicons } from '@expo/vector-icons';
import { Reveal } from '@/components/ui/reveal';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { CigarArt } from '@/components/cigar-art';
import { FavButton } from '@/components/fav-button';
import { StockBadge } from '@/components/stock-badge';
import { tap } from '@/components/ui/primitives';
import { alertOutline, alertState, type AlertState } from '@/lib/alerts';
import { captureMorph, useMorphCard } from '@/lib/hero-morph';
import { colors, fonts, radius, wrapperColors } from '@/theme';
import type { CollectionItem, WrapperShade } from '@/types';

/** Tint laid over a sold-out card's image. */
const OUT_TINT = 'rgba(229,88,91,0.08)';

type PressEvt = { stopPropagation?: () => void; preventDefault?: () => void };
const stop = (e: PressEvt) => {
  e?.stopPropagation?.();
  e?.preventDefault?.();
};

/**
 * Red / ember 2px ring drawn as an absolute overlay, so it never changes the box size.
 * `inset` = the parent's own border width (the overlay then covers that border exactly).
 */
export function AlertRing({
  state,
  inset = 0,
  rounded = radius.lg,
  tint,
}: {
  state: AlertState;
  inset?: number;
  rounded?: number;
  /** Add the subtle red wash on sold-out cards. */
  tint?: boolean;
}) {
  const o = alertOutline(state);
  if (!o) return null;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.ring,
        { top: -inset, left: -inset, right: -inset, bottom: -inset, borderRadius: rounded },
        o,
        tint && state === 'out' && { backgroundColor: OUT_TINT },
      ]}
    />
  );
}

/** The one meta-chip rule shared by every card: « ★ 4,6 ». */
export const starTag = (rating: number) => `★ ${(Math.round(rating * 10) / 10).toFixed(1).replace('.', ',')}`;

/** Glass "+" pill pinned bottom-right of a card image: same pill, size and spot as the « − n + » stepper. */
export function CardPlus({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={(e) => {
        stop(e);
        tap();
        onPress();
      }}
      style={styles.stepper}>
      {({ pressed }) => (
        <View style={[styles.stepBtn, pressed && styles.stepPressed]}>
          <Ionicons name="add" size={16} color={colors.text} />
        </View>
      )}
    </Pressable>
  );
}

/** Compact glass stepper "− n +" pinned bottom-right of a card image. */
export function CardStepper({
  count,
  name,
  onMinus,
  onPlus,
}: {
  count: number;
  name: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  const empty = count === 0;
  return (
    <View style={styles.stepper}>
      <Pressable
        disabled={empty}
        hitSlop={6}
        onPress={(e) => {
          stop(e);
          tap();
          onMinus();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Retirer un ${name}`}
        style={({ pressed }) => [styles.stepBtn, empty && { opacity: 0.35 }, pressed && styles.stepPressed]}>
        <Ionicons name="remove" size={16} color={colors.text} />
      </Pressable>
      <Text style={styles.count} accessibilityLabel={`${count} en stock`}>
        {count}
      </Text>
      <Pressable
        hitSlop={6}
        onPress={(e) => {
          stop(e);
          tap();
          onPlus();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Ajouter un ${name}`}
        style={({ pressed }) => [styles.stepBtn, pressed && styles.stepPressed]}>
        <Ionicons name="add" size={16} color={colors.text} />
      </Pressable>
    </View>
  );
}

/**
 * Editorial product card (fashion e-shop style): tall 4:5 image block with iPhone
 * continuous corners. SINGLE SOURCE OF TRUTH for card controls, identical on every page:
 *  - top-left: heart (FavButton) · top-right: stock alert badge (low / out only when the pill shows the count)
 *  - bottom-left: ONE meta chip (« ★ 4,6 ») · bottom-right: glass pill « − n + » when in the cave,
 *    the same pill with just « + » otherwise (same spot, same size: always under the thumb)
 *  - under the image: name + price, then ONE meta line (vitola · pays). No card box.
 */
export const CigarCard = memo(function CigarCard({
  width,
  shade,
  photoUri,
  image,
  title,
  subtitle,
  price,
  tag,
  catalogId,
  item,
  dim,
  stock,
  onIncrement,
  onDecrement,
  onAdd,
  action,
  wideAction,
  subRight,
  onPress,
  onLongPress,
  accessibilityLabel,
  accessibilityRole = 'button',
  style,
}: {
  width: number;
  shade: WrapperShade;
  photoUri?: string;
  /** Bundled licensed photo (require id) when the user has no own photo. */
  image?: number;
  title: string;
  subtitle?: string;
  /** One real price (no fake discounts). */
  price?: string;
  /** ONE small meta chip, bottom-left on the image (rule everywhere: « ★ 4,6 »). */
  tag?: string;
  /** Shows the favourite heart (top-left). */
  catalogId?: string;
  /** Owned cave item: stock badge (top-right) + alert outline. */
  item?: CollectionItem;
  /** Sold out: art slightly dimmed. */
  dim?: boolean;
  /** In the cave: count shown in the « − n + » pill (needs onIncrement / onDecrement). */
  stock?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  /** Not in the cave: the same pill with just « + » (add to cave). */
  onAdd?: () => void;
  /** Override for the bottom-right control (e.g. compare check). Prefer stock/onAdd. */
  action?: ReactNode;
  /** The action is a stepper showing the count: the corner badge then only shows alerts. */
  wideAction?: boolean;
  /** Small trailing control on the subline row (e.g. edit pencil). */
  subRight?: ReactNode;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityLabel: string;
  accessibilityRole?: 'button' | 'link';
  style?: StyleProp<ViewStyle>;
}) {
  const h = Math.round(width * 1.25);
  const stepper = stock !== undefined && !!onIncrement && !!onDecrement;
  const short = title.split(' ')[0];
  const control =
    action ??
    (stepper ? (
      <CardStepper count={stock} name={short} onMinus={onDecrement} onPlus={onIncrement} />
    ) : onAdd ? (
      <CardPlus label={`Ajouter ${title} à ma cave`} onPress={onAdd} />
    ) : null);
  // The stepper already shows the count: the corner badge then only shows a low / out alert.
  const countInPill = stepper || !!wideAction;
  // Narrow cards: the meta chip sits above the wide stepper instead of colliding with it.
  const raise = countInPill && width < 176;
  const tint = wrapperColors[shade] ?? colors.surfaceHigh;
  const state = item ? alertState(item) : 'none';
  // Very narrow cards (2 columns at 320 px): price goes under the name so the name keeps the full width.
  const stack = width < 160; // mono names need ~12 chars of room beside the price
  // Web: the photo grows into the detail page's hero (lib/hero-morph). Fallback art: plain transition.
  const imgRef = useRef<ComponentRef<typeof View>>(null);
  useMorphCard(imgRef);
  const hasPhoto = !!(photoUri || image);
  return (
    <Reveal auto>
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        if (hasPhoto) captureMorph(imgRef.current);
        onPress();
      }}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [{ width }, pressed && { opacity: 0.9 }, style]}>
      <View ref={imgRef} style={[styles.img, { height: h }]}>
        {photoUri || image ? (
          <Image source={photoUri ? { uri: photoUri } : image} style={[StyleSheet.absoluteFill, dim && { opacity: 0.5 }]} contentFit="cover" transition={150} />
        ) : (
          <LinearGradient colors={[tint + '26', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, styles.center, dim && { opacity: 0.45 }]}>
            <View style={[styles.shadow, { width: width * 0.62, top: h * 0.6 }]} />
            <View style={styles.art}>
              <CigarArt shade={shade} width={Math.round(width * 0.85)} />
            </View>
          </LinearGradient>
        )}
        {/* Bottom shade melting the image into the app background (keeps the stepper legible). */}
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', colors.bg + '8C', colors.bg + 'E6']}
          locations={[0, 0.6, 1]}
          style={styles.fade}
        />
        {state === 'out' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: OUT_TINT }]} />}
        <FavButton catalogId={catalogId} size={32} />
        {item && <StockBadge item={item} compact alertOnly={countInPill} />}
        {!!tag && (
          <View style={[styles.chip, raise && styles.chipRaised]} pointerEvents="none">
            <Text style={styles.chipText} numberOfLines={1}>
              {tag}
            </Text>
          </View>
        )}
        {control && <View style={styles.action}>{control}</View>}
        <AlertRing state={state} />
      </View>
      <View style={[styles.row, stack && styles.rowStack]}>
        <Text style={[styles.name, stack && styles.nameStack]} numberOfLines={2}>
          {title}
        </Text>
        {!!price && <Text style={styles.price}>{price}</Text>}
      </View>
      {(!!subtitle || subRight) && (
        <View style={styles.subRow}>
          <Text style={styles.sub} numberOfLines={1}>
            {subtitle}
          </Text>
          {subRight}
        </View>
      )}
    </Pressable>
    </Reveal>
  );
});

const styles = StyleSheet.create({
  img: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.06)',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%' },
  art: { transform: [{ rotate: '-28deg' }] },
  shadow: {
    position: 'absolute',
    height: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.45)',
    ...(Platform.OS === 'web' ? ({ filter: 'blur(9px)' } as object) : { opacity: 0.5 }),
  },
  ring: { position: 'absolute', borderCurve: 'continuous', zIndex: 4 },
  action: { position: 'absolute', right: 6, bottom: 6 },
  chip: {
    position: 'absolute',
    left: 8,
    bottom: 10,
    maxWidth: '60%',
    height: 22,
    paddingHorizontal: 8,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(15,11,8,0.55)',
  },
  chipRaised: { bottom: 48, maxWidth: '85%' },
  chipText: { fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 0.1, color: colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 3,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(15,11,8,0.62)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.18)',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { backgroundColor: 'rgba(255,255,255,0.14)' },
  count: { minWidth: 20, textAlign: 'center', fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  rowStack: { flexDirection: 'column', gap: 2 },
  name: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 19, letterSpacing: -0.2, color: colors.text },
  nameStack: { flex: 0, alignSelf: 'stretch' },
  price: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 19, letterSpacing: -0.3, color: colors.text, flexShrink: 0 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  sub: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 11.5, letterSpacing: -0.1, color: colors.textMuted },
});
