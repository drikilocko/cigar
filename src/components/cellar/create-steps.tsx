/**
 * Building blocks of the 3-step creation flows (humidor, cigar):
 *  - StepIndicator: 3 segments with labels, current one gold;
 *  - PhotoPicker: large preview, camera / gallery (optional photo step);
 *  - StepFooter: « Retour » + primary button, pinned at the bottom (never hidden, never animated).
 */
import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageSource } from 'expo-image';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, type IconName } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

const fade =
  Platform.OS === 'web'
    ? ({ transitionProperty: 'background-color, color', transitionDuration: '220ms', transitionTimingFunction: 'ease-out' } as unknown as ViewStyle)
    : null;

export function StepIndicator({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View style={styles.steps} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: steps.length, now: current + 1 }}>
      {steps.map((label, i) => {
        const on = i === current;
        const done = i < current;
        return (
          <View key={label} style={styles.step}>
            <View style={[styles.bar, fade, { backgroundColor: on ? colors.gold : done ? colors.goldDeep : colors.surfaceHigh }]} />
            <View style={styles.stepLabelRow}>
              <Text style={[styles.stepNum, fade, { color: on ? colors.gold : done ? colors.goldDeep : colors.textFaint }]}>{i + 1}</Text>
              <Text numberOfLines={1} style={[styles.stepLabel, fade, { color: on ? colors.text : done ? colors.textMuted : colors.textFaint }]}>
                {label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function PhotoPicker({
  source,
  onCamera,
  onLibrary,
  onRemove,
  hint,
  badge,
}: {
  /** Current photo (data URI or bundled asset); undefined = none yet. */
  source?: ImageSource | number;
  /** Must call the picker synchronously (web: pickers only open inside the tap). */
  onCamera: () => void;
  onLibrary: () => void;
  /** « Retirer »: back to the empty state (only for a photo the user added). */
  onRemove?: () => void;
  hint: string;
  /** Small caption on the photo (e.g. « Photo du catalogue »). */
  badge?: string;
}) {
  // Phones under 400 px: « Retirer » becomes icon-only so the three actions stay on one line.
  const compact = useWindowDimensions().width < 400;
  if (!source)
    return (
      <View style={{ gap: spacing.md }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Prendre une photo" onPress={onCamera} style={[styles.frame, styles.empty]}>
          <View style={styles.emptyIcon}>
            <Ionicons name="camera" size={30} color={colors.gold} />
          </View>
          <Text style={styles.emptyText}>{hint}</Text>
          <Text style={styles.required}>Facultatif</Text>
        </Pressable>
        <View style={styles.row}>
          <Button label="Caméra" icon="camera-outline" onPress={onCamera} style={{ flex: 1 }} />
          <Button label="Galerie" icon="images-outline" variant="secondary" onPress={onLibrary} style={{ flex: 1 }} />
        </View>
      </View>
    );
  return (
    <View style={styles.frame}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} />
      {!!badge && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      <View style={styles.overlayRow}>
        <Pill icon="camera-outline" label="Reprendre" onPress={onCamera} />
        <Pill icon="images-outline" label="Changer" onPress={onLibrary} />
        {onRemove && <Pill icon="trash-outline" label="Retirer" iconOnly={compact} onPress={onRemove} />}
      </View>
    </View>
  );
}

function Pill({ icon, label, onPress, iconOnly }: { icon: IconName; label: string; onPress: () => void; iconOnly?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.pill, iconOnly && styles.pillIcon, pressed && { opacity: 0.75 }]}>
      <Ionicons name={icon} size={16} color={colors.text} />
      {!iconOnly && <Text style={styles.pillText}>{label}</Text>}
    </Pressable>
  );
}

export function StepFooter({
  onBack,
  label,
  icon = 'arrow-forward',
  disabled,
  onPress,
}: {
  onBack?: () => void;
  label: string;
  icon?: IconName;
  disabled?: boolean;
  onPress: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.footerInner}>
        {onBack && <Button label="Retour" variant="secondary" size="lg" onPress={onBack} style={styles.backBtn} />}
        <Button label={label} icon={icon} size="lg" disabled={disabled} onPress={onPress} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.md },
  step: { flex: 1, minWidth: 0, gap: 6 },
  bar: { height: 3, borderRadius: 2, borderCurve: 'continuous' },
  stepLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0 },
  stepNum: { fontFamily: fonts.bold, fontSize: 11.5 },
  stepLabel: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: -0.2 },
  frame: {
    width: '100%',
    aspectRatio: 4 / 3,
    maxHeight: 360,
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.goldDeep,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
    marginBottom: spacing.xs,
  },
  emptyText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: 'center' },
  required: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  row: { flexDirection: 'row', gap: spacing.sm },
  overlayRow: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(8,6,4,0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.18)',
  },
  pillIcon: { width: 40, paddingHorizontal: 0, justifyContent: 'center' },
  pillText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  badge: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(8,6,4,0.72)',
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.text },
  footer: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerInner: { flexDirection: 'row', gap: spacing.sm, width: '100%', maxWidth: 680, alignSelf: 'center' },
  backBtn: { flexBasis: 120, flexGrow: 0 },
});
