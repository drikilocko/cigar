/** « Lieu » row of the stock-exit recap: the place, or what to do to get it + a manual fallback. */
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { tap } from '@/components/ui';
import type { SessionLocState } from '@/lib/location';
import { placeTitle, useRecentPlaces } from '@/lib/location-places';
import { colors, fonts, spacing } from '@/theme';
import type { GeoPlace } from '@/types';

import { LocationHelp, PlacePicker, isLocFailure } from './location-help';

const SHORT: Record<string, string> = {
  prompt: 'À activer',
  denied: 'Accès refusé',
  nogps: 'Localisation éteinte',
  unavailable: 'Localisation éteinte',
  timeout: 'Introuvable',
  insecure: 'Bloquée (http)',
  unsupported: 'Indisponible',
  off: 'Désactivé dans les Réglages',
  removed: 'Sans lieu',
  idle: 'Sans lieu',
};

export function LocationRow({
  state,
  place,
  onRemove,
  onRetry,
  onPick,
}: {
  state: SessionLocState;
  place: GeoPlace | null;
  onRemove: () => void;
  /** New attempt, permission prompt included. */
  onRetry: () => void;
  onPick?: (p: GeoPlace) => void;
}) {
  const recent = useRecentPlaces(4);
  const ok = state === 'ok' && !!place;
  const failed = isLocFailure(state);
  const text = state === 'loading' ? 'Localisation…' : ok ? placeTitle(place!) : SHORT[state] ?? 'Sans lieu';
  const showPicker = !!onPick && (failed || state === 'removed');

  return (
    <View style={styles.border}>
      <View style={styles.row}>
        <View style={[styles.icon, ok && { backgroundColor: colors.gold }]}>
          {state === 'loading' ? (
            <ActivityIndicator size="small" color={colors.gold} />
          ) : (
            <Icon name="pin" size={17} color={ok ? colors.onGold : colors.gold} active={ok} />
          )}
        </View>
        <Text style={styles.label}>Lieu</Text>
        <View style={styles.valueWrap}>
          <Text style={[styles.value, !ok && { color: colors.textMuted }]} testID="consume-location">
            {text}
          </Text>
          {ok && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retirer le lieu"
              hitSlop={10}
              onPress={() => {
                tap();
                onRemove();
              }}
              style={styles.x}>
              <Icon name="close" size={12} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          )}
          {state === 'removed' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Localiser"
              hitSlop={8}
              onPress={() => {
                tap();
                onRetry();
              }}>
              <Text style={styles.retry}>Localiser</Text>
            </Pressable>
          )}
        </View>
      </View>
      {(failed || showPicker) && (
        <View style={styles.more}>
          {failed && <LocationHelp state={state} onLocate={onRetry} />}
          {showPicker && <PlacePicker recent={recent} onPick={onPick!} title={failed ? 'Ou choisissez le lieu' : 'Choisir un lieu'} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(246,236,223,0.1)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 11, minHeight: 50 },
  icon: { width: 30, height: 30, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  label: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.textMuted, width: 62 },
  valueWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  value: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.text, textAlign: 'right', flexShrink: 1 },
  x: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(246,236,223,0.1)' },
  retry: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  more: { gap: spacing.md, paddingBottom: spacing.md },
});
