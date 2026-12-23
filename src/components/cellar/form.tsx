import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T, tap } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

/** Cross-platform destructive confirmation (Alert on native, window.confirm on web). */
export function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Simple info message (Alert on native, window.alert on web). */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

/** Pick a photo from the library. Returns the URI or undefined. Works on web too. */
export async function pickPhoto(): Promise<string | undefined> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Accès refusé', 'Autorisez l’accès à vos photos dans les réglages pour ajouter une image.');
      return undefined;
    }
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.7,
  });
  if (res.canceled || !res.assets?.length) return undefined;
  return res.assets[0].uri;
}

/** Parse a French-style decimal ("12,5") into a number. */
export const parseNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

export const todayISO = () => new Date().toISOString();

/** Labeled text field. */
export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T variant="caption">{label}</T>
      <TextInput
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.gold}
        {...rest}
        style={[styles.input, rest.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }, style]}
      />
      {hint && <T variant="small">{hint}</T>}
    </View>
  );
}

/** Quantity stepper (− value +). */
export function Stepper({ value, onChange, min = 1, max = 999 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  const btn = (icon: 'remove' | 'add', next: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Augmenter' : 'Diminuer'}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        tap();
        onChange(next);
      }}
      style={({ pressed }) => [styles.stepBtn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={22} color={colors.gold} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('remove', Math.max(min, value - 1), value <= min)}
      <Text style={styles.stepValue}>{value}</Text>
      {btn('add', Math.min(max, value + 1), value >= max)}
    </View>
  );
}

/** iOS-like modal header: Annuler · title · Enregistrer. */
export function SheetHeader({
  title,
  onCancel,
  onSave,
  saveLabel = 'Enregistrer',
  canSave = true,
}: {
  title: string;
  onCancel: () => void;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
}) {
  const insets = useSafeAreaInsets();
  // Small phones: tighter gutters + slightly smaller labels so the title is never cut to a few letters.
  const narrow = useWindowDimensions().width < 380;
  return (
    <View
      style={[
        styles.sheetHeader,
        { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm },
        narrow && { paddingHorizontal: spacing.lg, gap: spacing.sm },
      ]}>
      <Pressable hitSlop={10} onPress={onCancel} accessibilityRole="button" accessibilityLabel="Annuler" style={styles.sheetSide}>
        <Text style={[styles.cancel, narrow && { fontSize: 15 }]} numberOfLines={1}>Annuler</Text>
      </Pressable>
      <T variant="h3" numberOfLines={1} style={[styles.sheetTitle, narrow && { fontSize: 17 }]}>{title}</T>
      <View style={[styles.sheetSide, { alignItems: 'flex-end' }]}>
        {onSave && (
          <Pressable
            hitSlop={10}
            disabled={!canSave}
            onPress={() => {
              tap();
              onSave();
            }}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}>
            <Text style={[styles.save, narrow && { fontSize: 15 }, !canSave && { color: colors.textFaint }]} numberOfLines={1}>{saveLabel}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Horizontal wrap of chips with a caption label. */
export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="caption">{label}</T>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

export const formStyles = StyleSheet.create({
  section: { gap: spacing.lg, marginTop: spacing.xl },
  row: { flexDirection: 'row', gap: spacing.md },
  /** Button row that wraps on small phones instead of cutting labels ("Enreg…"). */
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  /** Secondary / short-label button in an `actions` row. */
  actionShort: { flexGrow: 1, flexBasis: 100 },
  /** Primary button (icon + longer label) in an `actions` row. */
  actionLong: { flexGrow: 1, flexBasis: 160 },
});

const styles = StyleSheet.create({
  input: {
    height: 48,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.pill, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    padding: 4,
    gap: spacing.md,
  },
  stepBtn: { width: 40, height: 40, borderRadius: 20, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 40, textAlign: 'center', fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  // Sides keep their natural width and grow equally; only the title may shrink (ellipsis as last resort).
  sheetSide: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' },
  sheetTitle: { flexShrink: 1, minWidth: 0, textAlign: 'center' },
  cancel: { fontFamily: fonts.medium, fontSize: 16, color: colors.textMuted },
  save: { fontFamily: fonts.semibold, fontSize: 16, color: colors.gold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
