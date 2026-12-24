import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { CigarArt } from '@/components/cigar-art';
import { FavButton } from '@/components/fav-button';
import { Icon } from '@/components/icons';
import { StockBadge } from '@/components/stock-badge';
import { tap } from '@/components/ui/primitives';
import { alertOutline, alertState, type AlertState } from '@/lib/alerts';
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

/** Round glass "+" pinned bottom-right of a card image. */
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
      style={({ pressed }) => [styles.plus, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
      <Icon name="plus" size={18} color={colors.text} />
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

/** Width the bottom-right action needs; below `RAISE_TAG_UNDER` the tag moves above it. */
const RAISE_TAG_UNDER = 180;

/**
 * Editorial product card (fashion e-shop style): tall 4:5 image block with iPhone
 * continuous corners and overlays (heart top-left, stock badge top-right, tag
 * bottom-left, action bottom-right), then name + price and a muted subline, no card box.
 * Used by the cave grid, home rails and Découvrir so every cigar card looks the same.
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
  tag?: string;
  /** Shows the favourite heart (top-left). */
  catalogId?: string;
  /** Owned cave item: stock badge (top-right) + alert outline. */
  item?: CollectionItem;
  /** Sold out: art slightly dimmed. */
  dim?: boolean;
  /** Bottom-right overlay (CardPlus / CardStepper). */
  action?: ReactNode;
  /** The action is a stepper: on narrow cards the tag is lifted above it. */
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
  const tint = wrapperColors[shade] ?? colors.surfaceHigh;
  const state = item ? alertState(item) : 'none';
  const raise = wideAction && width < RAISE_TAG_UNDER;
  // Very narrow cards (2 columns at 320 px): price goes under the name so the name keeps the full width.
  const stack = width < 160; // mono names need ~12 chars of room beside the price
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => [{ width }, pressed && { opacity: 0.9 }, style]}>
      <View style={[styles.img, { height: h }]}>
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
        {/* Bottom shade melting the image into the app background (keeps tag/stepper legible). */}
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', colors.bg + '8C', colors.bg + 'E6']}
          locations={[0, 0.6, 1]}
          style={styles.fade}
        />
        {state === 'out' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: OUT_TINT }]} />}
        <FavButton catalogId={catalogId} size={32} />
        {item && <StockBadge item={item} compact />}
        {!!tag && (
          <Text style={[styles.tag, raise && styles.tagRaised]} numberOfLines={1}>
            {tag}
          </Text>
        )}
        {action && <View style={styles.action}>{action}</View>}
        <AlertRing state={state} />
      </View>
      <View style={[styles.row, stack && styles.rowStack]}>
        <Text style={[styles.name, stack && styles.nameStack]} numberOfLines={3}>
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
  tag: {
    position: 'absolute',
    left: 10,
    bottom: 11,
    maxWidth: '70%',
    fontFamily: fonts.medium,
    fontSize: 10.5,
    letterSpacing: 0.2,
    color: colors.textMuted,
  },
  tagRaised: { bottom: 46, maxWidth: '85%' },
  action: { position: 'absolute', right: 4, bottom: 4 },
  plus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
