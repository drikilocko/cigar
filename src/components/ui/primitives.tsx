import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  type TextProps,
  useWindowDimensions,
  View,
  type ViewStyle,
  type StyleProp,
} from 'react-native';

import { colors, fonts, radius, spacing, type } from '@/theme';

import { RevealText } from './reveal';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const tap = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {});
};

/* ---------------- Text ---------------- */

type Variant = keyof typeof type;
export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[type[variant], style]} />;
}

/* ---------------- Card ---------------- */

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const body = [styles.card, padded && { padding: spacing.lg }, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [body, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/* ---------------- Button ---------------- */

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'lg' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = buttonVariants[variant];
  const h = size === 'lg' ? 56 : size === 'sm' ? 38 : 48;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={() => {
        tap(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { height: h, backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && { opacity: 0.45 },
        pressed && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={v.fg} />}
          <Text numberOfLines={1} style={[styles.buttonText, { color: v.fg, fontSize: size === 'sm' ? 13 : 15 }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const buttonVariants = {
  primary: { bg: colors.gold, fg: colors.onGold, border: colors.gold },
  secondary: { bg: colors.surfaceHigh, fg: colors.text, border: colors.border },
  ghost: { bg: 'transparent', fg: colors.gold, border: 'transparent' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: 'transparent' },
};

/* ---------------- IconButton ---------------- */

export function IconButton({
  icon,
  onPress,
  label,
  tone = 'default',
  size = 40,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: 'default' | 'gold' | 'danger';
  size?: number;
}) {
  const fg = tone === 'gold' ? colors.onGold : tone === 'danger' ? colors.danger : colors.text;
  const bg = tone === 'gold' ? colors.gold : tone === 'danger' ? colors.dangerSoft : colors.surfaceHigh;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, borderCurve: 'continuous', backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
        pressed && styles.pressed,
      ]}>
      <Ionicons name={icon} size={size * 0.48} color={fg} />
    </Pressable>
  );
}

/* ---------------- Chip ---------------- */

export function Chip({
  label,
  selected,
  onPress,
  icon,
  color,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
}) {
  const content = (
    <>
      {color && <View style={[styles.dot, { backgroundColor: color }]} />}
      {icon && <Ionicons name={icon} size={14} color={selected ? colors.onGold : colors.textMuted} />}
      <Text numberOfLines={1} style={[styles.chipText, selected && { color: colors.onGold }]}>{label}</Text>
    </>
  );
  const s = [styles.chip, selected && styles.chipSelected];
  if (!onPress) return <View style={s}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [s, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

/* ---------------- Segmented ---------------- */

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  // Narrow phones (≤ 360 px): slightly smaller labels so 3–4 segments fit without ellipsis.
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              tap();
              onChange(o.key);
            }}
            style={[styles.segment, active && styles.segmentActive]}>
            <Text numberOfLines={1} style={[styles.segmentText, narrow && { fontSize: 13 }, active && { color: colors.onGold }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- Stars ---------------- */

export function Stars({
  value,
  onChange,
  size = 16,
  color = colors.gold,
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: number;
  color?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: onChange ? 6 : 2 }} accessibilityLabel={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const name: IconName = value >= i ? 'star' : value >= i - 0.5 ? 'star-half' : 'star-outline';
        const icon = <Ionicons name={name} size={size} color={value >= i - 0.5 ? color : colors.textFaint} />;
        if (!onChange) return <View key={i}>{icon}</View>;
        return (
          <Pressable
            key={i}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${i} étoile${i > 1 ? 's' : ''}`}
            onPress={() => {
              tap();
              onChange(i);
            }}>
            {icon}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- Layout helpers ---------------- */

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitle}>
        <RevealText style={type.caption}>{title}</RevealText>
      </View>
      {action && onAction && (
        <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={action} onPress={onAction}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Row({
  icon,
  label,
  value,
  onPress,
  danger,
  last,
}: {
  icon?: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  const inner = (
    <View style={[styles.row, !last && styles.rowBorder]}>
      {icon && <Ionicons name={icon} size={19} color={danger ? colors.danger : colors.gold} />}
      {/* Mono font ≈ 8.6 px/char at 14: the label keeps room for its longest word, so it never splits mid-word; the value ellipsizes first. */}
      <Text
        style={[styles.rowLabel, { minWidth: Math.min(140, Math.max(...label.split(/\s+/).map((w) => w.length)) * 8.6 + 2) }, danger && { color: colors.danger }]}
        numberOfLines={2}>
        {label}
      </Text>
      {value != null && <Text style={styles.rowValue} numberOfLines={1} ellipsizeMode="tail">{value}</Text>}
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value != null ? `${label} : ${value}` : label} onPress={() => { tap(); onPress(); }} style={({ pressed }) => pressed && styles.pressed}>
      {inner}
    </Pressable>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <T variant="caption" numberOfLines={1}>{label}</T>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {hint && <T variant="small">{hint}</T>}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  /** One short line at most — optional: the title often says enough. */
  body?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={colors.gold} />
      </View>
      <T variant="h3" style={{ textAlign: 'center' }}>{title}</T>
      {body ? <T variant="bodyMuted" style={{ textAlign: 'center', maxWidth: 300 }}>{body}</T> : null}
      {action && onAction && <Button label={action} icon="add" onPress={onAction} style={{ marginTop: spacing.sm }} />}
    </View>
  );
}

export function Banner({ icon, text, tone = 'info' }: { icon: IconName; text: string; tone?: 'info' | 'warning' | 'danger' | 'success' }) {
  const map = {
    info: [colors.goldSoft, colors.gold],
    warning: [colors.emberSoft, colors.ember],
    danger: [colors.dangerSoft, colors.danger],
    success: [colors.successSoft, colors.success],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={18} color={fg} />
      <Text style={[styles.bannerText]}>{text}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill, borderCurve: 'continuous',
    paddingHorizontal: spacing.xl,
    borderWidth: 1,
  },
  buttonText: { fontFamily: fonts.semibold, letterSpacing: -0.3, flexShrink: 1, textAlign: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    flexShrink: 0,
    maxWidth: '100%',
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text, flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill, borderCurve: 'continuous',
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segment: { flex: 1, minWidth: 0, paddingHorizontal: 6, height: 36, borderRadius: radius.pill, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.gold },
  segmentText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xxxl,
    marginBottom: spacing.md + 2,
  },
  sectionTitle: { flex: 1, minWidth: 0 },
  // Quiet by default: the action is there when needed, it doesn't compete with the gold accents.
  sectionAction: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted, flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 15, minHeight: 52 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowLabel: { flex: 1, flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  rowValue: { flexShrink: 1, maxWidth: '50%', fontFamily: fonts.body, fontSize: 13, letterSpacing: -0.3, color: colors.textMuted, textAlign: 'right' },
  stat: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderRadius: radius.lg, borderCurve: 'continuous',
    padding: spacing.md,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  statValue: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center',
  },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderCurve: 'continuous' },
  bannerText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
});
