import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, T, tap } from '@/components/ui';
import { money, shortDate } from '@/lib/format';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Settings } from '@/types';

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

/** Press-and-hold auto-repeat for ± buttons: one step per tap, then accelerating repeats. */
function useAutoRepeat(step: () => boolean) {
  const stepRef = useRef(step);
  stepRef.current = step;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeated = useRef(false);
  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  return {
    onPressIn: () => {
      stop();
      repeated.current = false;
      let delay = 160;
      const tick = () => {
        repeated.current = true;
        if (!stepRef.current()) return stop();
        delay = Math.max(35, delay * 0.85);
        timer.current = setTimeout(tick, delay);
      };
      timer.current = setTimeout(tick, 400);
    },
    onPressOut: stop,
    onPress: () => {
      if (!repeated.current) stepRef.current();
      repeated.current = false;
    },
  };
}

/** "12,5" for display (French decimal comma, at most 2 decimals). */
export const fmtNum = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

function StepBtn({ icon, disabled, small, step }: { icon: 'remove' | 'add'; disabled: boolean; small?: boolean; step: () => boolean }) {
  const repeat = useAutoRepeat(step);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Augmenter' : 'Diminuer'}
      disabled={disabled}
      hitSlop={6}
      onPress={repeat.onPress}
      onPressOut={repeat.onPressOut}
      onPressIn={() => {
        tap();
        repeat.onPressIn();
      }}
      style={({ pressed }) => [styles.stepBtn, small && styles.stepBtnSm, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={small ? 19 : 22} color={colors.gold} />
    </Pressable>
  );
}

/**
 * Number stepper (− value +). The value is typeable; holding ± repeats faster and faster.
 * `step`: e.g. 0.5 for a temperature.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  step = 1,
  size = 'md',
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  size?: 'md' | 'sm';
  /** Accessible name of the value field ("Quantité", "Humidité"…). */
  label?: string;
}) {
  // Raw text only while typing; otherwise the formatted value is shown.
  const [text, setText] = useState<string | null>(null);
  const bump = (dir: 1 | -1) => () => {
    const next = Math.min(max, Math.max(min, Math.round((value + dir * step) / step) * step));
    if (next === value) return false;
    setText(null);
    onChange(next);
    return true;
  };
  const small = size === 'sm';
  return (
    <View style={[styles.stepper, small && { gap: spacing.xs }]}>
      <StepBtn icon="remove" small={small} disabled={value <= min} step={bump(-1)} />
      <TextInput
        value={text ?? fmtNum(value)}
        onChangeText={(t) => {
          setText(t);
          const n = parseNum(t);
          if (Number.isFinite(n) && n >= min && n <= max) onChange(Math.round(n * 100) / 100);
        }}
        onBlur={() => setText(null)}
        selectTextOnFocus
        keyboardType={step % 1 === 0 ? 'number-pad' : 'decimal-pad'}
        accessibilityLabel={label}
        selectionColor={colors.gold}
        maxLength={6}
        style={[styles.stepValue, small && styles.stepValueSm]}
      />
      <StepBtn icon="add" small={small} disabled={value >= max} step={bump(1)} />
    </View>
  );
}

export const QTY_PRESETS = [1, 5, 10, 20, 25];

/** Quantity: typeable stepper + one-tap presets (a box of 25 = 1 tap). */
export function QuantityField({
  value,
  onChange,
  label = 'Quantité',
  presets = QTY_PRESETS,
}: {
  value: number;
  onChange: (v: number) => void;
  label?: string;
  presets?: number[];
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="caption">{label}</T>
      <View style={styles.qtyRow}>
        <Stepper value={value} onChange={onChange} label={label} />
        <View style={[styles.wrap, { flexShrink: 1, minWidth: 0 }]}>
          {presets.map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${n} cigare${n > 1 ? 's' : ''}`}
              accessibilityState={{ selected: value === n }}
              onPress={() => {
                tap();
                onChange(n);
              }}
              style={({ pressed }) => [styles.preset, value === n && styles.presetOn, pressed && { opacity: 0.7 }]}>
              <Text style={[styles.presetText, value === n && { color: colors.onGold }]}>{n}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * Price per cigar, typed as is or as a box price ("La boîte" → box ÷ quantity).
 * `value` / `onChange` always carry the unit price string.
 */
export function PriceField({
  value,
  onChange,
  qty,
  currency,
  hint,
}: {
  value: string;
  onChange: (v: string) => void;
  qty: number;
  currency: Settings['currency'];
  hint?: string;
}) {
  const [box, setBox] = useState(false);
  const [boxText, setBoxText] = useState('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!box) return;
    const b = parseNum(boxText);
    onChangeRef.current(Number.isFinite(b) && qty > 0 ? String(Math.round((b / qty) * 100) / 100) : '');
  }, [box, boxText, qty]);

  const toggle = (next: boolean) => {
    if (next === box) return;
    tap();
    if (next) {
      const u = parseNum(value);
      setBoxText(Number.isFinite(u) ? fmtNum(u * qty) : '');
    }
    setBox(next);
  };
  const unit = parseNum(value);

  return (
    <View style={{ gap: 6 }}>
      <View style={styles.priceHead}>
        <T variant="caption" numberOfLines={1}>
          {box ? `Prix de la boîte (${currency})` : `Prix / pièce (${currency})`}
        </T>
        <View style={styles.toggle}>
          {[false, true].map((b) => (
            <Pressable
              key={String(b)}
              accessibilityRole="button"
              accessibilityState={{ selected: box === b }}
              onPress={() => toggle(b)}
              style={[styles.toggleOpt, box === b && styles.toggleOn]}>
              <Text style={[styles.toggleText, box === b && { color: colors.onGold }]} numberOfLines={1}>
                {b ? 'Prix de la boîte' : 'À la pièce'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <TextInput
        value={box ? boxText : value}
        onChangeText={box ? setBoxText : onChange}
        keyboardType="decimal-pad"
        placeholder="0"
        accessibilityLabel={box ? 'Prix de la boîte' : 'Prix à la pièce'}
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.gold}
        style={styles.input}
      />
      {Number.isFinite(unit) && qty > 0 && (
        <T variant="small">
          {box ? `Soit ${money(unit, currency)} / pièce · ${qty} cigares` : `Total : ${money(unit * qty, currency)}`}
        </T>
      )}
      {hint && <T variant="small" style={{ color: colors.textFaint }}>{hint}</T>}
    </View>
  );
}

const DAY = 86_400_000;
const dayKey = (t: number | string) => new Date(t).toDateString();

/** Purchase date: Aujourd’hui · Hier · Choisir… (‹ date › stepper, never in the future). */
export function DateField({ value, onChange, label = 'Date d’achat' }: { value: string; onChange: (iso: string) => void; label?: string }) {
  const now = Date.now();
  const key = dayKey(value);
  const today = dayKey(now);
  const yesterday = dayKey(now - DAY);
  const [open, setOpen] = useState(false);
  const custom = open || (key !== today && key !== yesterday);
  const shift = (days: number) => () => {
    const next = new Date(value).getTime() + days * DAY;
    if (next > Date.now()) return false;
    onChange(new Date(next).toISOString());
    return true;
  };
  const pick = (t: number) => {
    setOpen(false);
    onChange(new Date(t).toISOString());
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <T variant="caption">{label}</T>
      <View style={styles.wrap}>
        <Chip label="Aujourd’hui" selected={!custom && key === today} onPress={() => pick(Date.now())} />
        <Chip label="Hier" selected={!custom && key === yesterday} onPress={() => pick(Date.now() - DAY)} />
        <Chip label={custom ? shortDate(value) : 'Choisir…'} icon="calendar-outline" selected={custom} onPress={() => setOpen(true)} />
      </View>
      {custom && (
        <View style={[styles.stepper, { gap: spacing.sm }]}>
          <StepBtn icon="remove" disabled={false} step={shift(-1)} />
          <Text style={styles.dateValue} numberOfLines={1}>{shortDate(value)}</Text>
          <StepBtn icon="add" disabled={key === today} step={shift(1)} />
        </View>
      )}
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
        <Text style={[styles.cancel, narrow && { fontSize: 13 }]} numberOfLines={1}>Annuler</Text>
      </Pressable>
      <T variant="h3" numberOfLines={1} style={[styles.sheetTitle, narrow && { fontSize: 16 }]}>{title}</T>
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
            <Text style={[styles.save, narrow && { fontSize: 13 }, !canSave && { color: colors.textFaint }]} numberOfLines={1}>{saveLabel}</Text>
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
  actionLong: { flexGrow: 1, flexBasis: 230 }, // mono labels: side by side only when both fit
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
  stepBtnSm: { width: 34, height: 34, borderRadius: 17 },
  stepValue: { width: 56, height: 40, padding: 0, textAlign: 'center', fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  stepValueSm: { width: 50, height: 34, fontSize: 17 },
  dateValue: { minWidth: 128, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  qtyRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  preset: {
    minWidth: 44,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  presetOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  presetText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  priceHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  toggle: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.surface, flexShrink: 0 },
  toggleOpt: { height: 28, paddingHorizontal: 10, borderRadius: radius.pill, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.gold },
  toggleText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.textMuted },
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
  cancel: { fontFamily: fonts.medium, fontSize: 14.5, letterSpacing: -0.3, color: colors.textMuted },
  save: { fontFamily: fonts.semibold, fontSize: 14.5, letterSpacing: -0.3, color: colors.gold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
