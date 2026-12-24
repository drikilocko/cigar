/**
 * Location UI shared by the stock-exit sheet, the tasting form, the log editor and Settings:
 *  - LocationHelp: what went wrong + the exact steps for this device + one action button
 *  - PlacePicker:  usual places as one-tap chips + « Saisir un lieu » (never blocks the flow)
 */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, tap } from '@/components/ui';
import { locationHelp, manualPlace, runHelpAction, type LocFailure } from '@/lib/location';
import { placeName } from '@/lib/location-places';
import { colors, fonts, radius, spacing } from '@/theme';
import type { GeoPlace } from '@/types';

export const isLocFailure = (s: string): s is LocFailure | 'unavailable' =>
  ['prompt', 'denied', 'nogps', 'timeout', 'insecure', 'unsupported', 'unavailable'].includes(s);

export function LocationHelp({
  state,
  onLocate,
  bare,
}: {
  state: LocFailure | 'unavailable';
  /** Start a new location attempt (with the permission prompt if needed). */
  onLocate: () => void;
  /** No card chrome (when nested in another card). */
  bare?: boolean;
}) {
  const h = locationHelp(state);
  const prompt = state === 'prompt';
  const act = async () => {
    if (!h.action) return;
    tap();
    if ((await runHelpAction(h.action.kind)) === 'locate') onLocate();
  };
  // After opening the OS settings, the user comes back and simply retries.
  const secondaryRetry = h.action && h.action.kind !== 'retry' && h.action.kind !== 'ask';

  return (
    <View style={[!bare && styles.card, prompt && !bare && styles.cardPrompt]} testID={`loc-help-${state}`} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <View style={[styles.icon, state === 'insecure' || state === 'denied' ? styles.iconWarn : null]}>
          <Ionicons
            name={prompt ? 'location-outline' : state === 'insecure' ? 'lock-closed-outline' : state === 'denied' ? 'location-outline' : 'navigate-outline'}
            size={16}
            color={state === 'denied' || state === 'insecure' ? colors.warning : colors.gold}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={styles.title}>{h.title}</Text>
          <Text style={styles.body}>{h.body}</Text>
        </View>
      </View>
      {!!h.steps?.length && (
        <View style={styles.steps}>
          {h.steps.map((s, i) => (
            <View key={i} style={styles.step}>
              <Text style={styles.stepN}>{i + 1}</Text>
              <Text style={styles.stepText}>{s}</Text>
            </View>
          ))}
        </View>
      )}
      {(h.action || secondaryRetry) && (
        <View style={styles.actions}>
          {h.action && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={h.action.label}
              onPress={act}
              testID="loc-help-action"
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
              <Ionicons
                name={h.action.kind === 'settings' ? 'settings-outline' : h.action.kind === 'retry' ? 'refresh' : 'locate'}
                size={15}
                color={colors.onGold}
              />
              <Text style={styles.btnText} numberOfLines={1}>{h.action.label}</Text>
            </Pressable>
          )}
          {secondaryRetry && (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                tap();
                onLocate();
              }}
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
              <Text style={styles.linkText}>Réessayer</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

/** Usual places + manual entry. `onPick` receives a recent place or a typed one (`manual: true`). */
export function PlacePicker({
  recent,
  onPick,
  selected,
  title = 'Ou choisissez le lieu',
}: {
  recent: GeoPlace[];
  onPick: (p: GeoPlace) => void;
  selected?: GeoPlace | null;
  title?: string;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const submit = () => {
    const v = text.trim();
    if (!v) return;
    tap();
    onPick(manualPlace(v));
    setText('');
    setTyping(false);
  };
  const sel = selected ? placeName(selected).toLowerCase() : '';

  return (
    <View style={styles.picker} testID="place-picker">
      <Text style={styles.pickerTitle}>{title}</Text>
      <View style={styles.chips}>
        {recent.map((p) => {
          const name = placeName(p);
          return (
            <Chip key={name} label={name} icon="location-outline" selected={!!sel && sel === name.toLowerCase()} onPress={() => onPick(p)} />
          );
        })}
        {!typing && <Chip label="Saisir un lieu" icon="create-outline" onPress={() => setTyping(true)} />}
      </View>
      {typing && (
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={submit}
            autoFocus
            placeholder="Maison, Lounge Le Corona, Paris…"
            placeholderTextColor={colors.textFaint}
            returnKeyType="done"
            autoCapitalize="sentences"
            maxLength={80}
            style={styles.input}
            accessibilityLabel="Nom du lieu"
            testID="place-input"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Valider le lieu"
            disabled={!text.trim()}
            onPress={submit}
            testID="place-submit"
            style={({ pressed }) => [styles.ok, !text.trim() && { opacity: 0.4 }, pressed && styles.pressed]}>
            <Ionicons name="checkmark" size={18} color={colors.onGold} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.1)',
  },
  cardPrompt: { backgroundColor: colors.goldSoft, borderColor: 'rgba(230,186,108,0.28)' },
  head: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWarn: { backgroundColor: 'rgba(233,162,59,0.14)' },
  title: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.textMuted },
  steps: { gap: 6, paddingLeft: 2 },
  step: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  stepN: {
    width: 18,
    height: 18,
    borderRadius: 9,
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: fonts.bold,
    fontSize: 10.5,
    color: colors.gold,
    backgroundColor: colors.goldSoft,
    overflow: 'hidden',
    marginTop: 1,
  },
  stepText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18, color: colors.text },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.lg },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
    maxWidth: '100%',
  },
  btnText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onGold, flexShrink: 1 },
  link: { paddingVertical: 6 },
  linkText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  picker: { gap: spacing.sm },
  pickerTitle: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 0,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.14)',
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16, // ≥16 px: iOS Safari does not zoom on focus
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  ok: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
