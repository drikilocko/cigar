import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, T, tap } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

import { timeLabel } from './meta';
import { lazyDateFormat } from '@/i18n/lang';

export type WhenMode = 'now' | '1h' | 'yesterday' | 'custom';

const PRESETS: { key: WhenMode; label: string }[] = [
  { key: 'now', label: 'Maintenant' },
  { key: '1h', label: 'Il y a 1 h' },
  { key: 'yesterday', label: 'Hier soir' },
];

const DAY_MS = 86_400_000;
const WEEKDAY = lazyDateFormat({ weekday: 'short', day: 'numeric' });
const LONG = lazyDateFormat({ weekday: 'long', day: 'numeric', month: 'long' });

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Never in the future: a tasting is always in the past. */
const clamp = (d: Date) => new Date(Math.min(d.getTime(), Date.now())).toISOString();

export function presetIso(mode: Exclude<WhenMode, 'custom'>) {
  const d = new Date();
  if (mode === '1h') d.setHours(d.getHours() - 1);
  if (mode === 'yesterday') {
    d.setDate(d.getDate() - 1);
    d.setHours(21, 0, 0, 0);
  }
  return d.toISOString();
}

const daysAgo = (iso: string) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / DAY_MS);

/** "Aujourd'hui à 21:30", "Hier à 21:00", "Lundi 14 décembre à 20:15". */
export function whenLabel(iso: string) {
  const n = daysAgo(iso);
  const day = n === 0 ? "Aujourd'hui" : n === 1 ? 'Hier' : LONG.format(new Date(iso));
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} à ${timeLabel(iso)}`;
}

/**
 * "Quand" field of the tasting forms: one-tap presets, and "Choisir…" for any moment of the last 7 days
 * (day chips + hour / minute steppers, no native picker needed). "Hier soir" opens the same panel at 21:00.
 */
export function WhenPicker({
  value,
  onChange,
  initialMode = 'now',
}: {
  value: string;
  onChange: (iso: string) => void;
  /** null: an existing date that matches no preset (editing a saved tasting). */
  initialMode?: WhenMode | null;
}) {
  const [mode, setMode] = useState<WhenMode | null>(initialMode);
  // Labels of the last 7 days, fixed when the picker opens.
  const [days] = useState(() =>
    Array.from({ length: 7 }, (_, i) =>
      i === 0 ? "Aujourd'hui" : i === 1 ? 'Hier' : WEEKDAY.format(new Date(startOfDay(new Date()) - i * DAY_MS + DAY_MS / 2)),
    ),
  );
  const open = mode === 'yesterday' || mode === 'custom';
  const d = new Date(value);

  const choose = (m: WhenMode) => {
    setMode(m);
    if (m !== 'custom') onChange(presetIso(m));
  };

  const setDay = (offset: number) => {
    const next = new Date(startOfDay(new Date()) - offset * DAY_MS);
    next.setHours(d.getHours(), d.getMinutes(), 0, 0);
    setMode('custom');
    onChange(clamp(next));
  };

  // Steppers wrap inside the chosen day (23 h + 1 → 0 h) so the day never changes behind the user's back.
  const shift = (unit: 'h' | 'm', delta: number) => {
    const next = new Date(d);
    if (unit === 'h') next.setHours((d.getHours() + delta + 24) % 24);
    else next.setMinutes((Math.round(d.getMinutes() / 5) * 5 + delta + 60) % 60);
    next.setSeconds(0, 0);
    onChange(clamp(next));
  };

  const dayOffset = daysAgo(value);

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.wrap}>
        {PRESETS.map((p) => (
          <Chip key={p.key} label={p.label} selected={mode === p.key} onPress={() => choose(p.key)} />
        ))}
        <Chip label="Choisir…" icon="calendar-outline" selected={mode === 'custom'} onPress={() => choose('custom')} />
      </View>
      <T variant="small">{whenLabel(value)}</T>

      {open && (
        <View style={styles.panel}>
          <View style={styles.wrap}>
            {days.map((label, i) => (
              <Chip
                key={i}
                label={label}
                selected={dayOffset === i}
                onPress={() => setDay(i)}
              />
            ))}
          </View>
          <View style={styles.timeRow}>
            <Step label="Heure" value={String(d.getHours()).padStart(2, '0')} onMinus={() => shift('h', -1)} onPlus={() => shift('h', 1)} />
            <Step label="Minutes" value={String(d.getMinutes()).padStart(2, '0')} onMinus={() => shift('m', -5)} onPlus={() => shift('m', 5)} />
          </View>
        </View>
      )}
    </View>
  );
}

function Step({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={styles.step}>
      <StepButton icon="remove" label={`${label} : moins`} onPress={onMinus} />
      <View style={{ alignItems: 'center', minWidth: 40 }}>
        <Text style={styles.value}>{value}</Text>
        <T variant="small" style={{ fontSize: 11 }}>{label}</T>
      </View>
      <StepButton icon="add" label={`${label} : plus`} onPress={onPlus} />
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'add' | 'remove'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={18} color={colors.gold} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  panel: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', flexWrap: 'wrap', gap: spacing.md },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: colors.text, fontVariant: ['tabular-nums'] },
});
