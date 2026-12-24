import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { LocationHelp, PlacePicker, isLocFailure } from '@/components/location/location-help';
import { T, tap } from '@/components/ui';
import type { SessionLocState } from '@/lib/location';
import { placeTitle, useRecentPlaces } from '@/lib/location-places';
import { colors, fonts, radius, spacing } from '@/theme';
import type { GeoPlace } from '@/types';

export type CaptureState = SessionLocState;

/**
 * Location card of the tasting form: spinner → place, with refresh / remove.
 * Any failure (not allowed yet, refused, GPS off, http origin…) says what to do on this device,
 * and the usual places + « Saisir un lieu » are always offered so the form is never blocked.
 */
export function LocationCapture({
  state,
  place,
  onRefresh,
  onRemove,
  recent,
  onPick,
}: {
  state: CaptureState;
  place?: GeoPlace | null;
  /** New attempt, permission prompt included. */
  onRefresh: () => void;
  onRemove: () => void;
  /** @deprecated the card reads the usual places itself (journal + stock exits). */
  recent?: GeoPlace[];
  onPick?: (p: GeoPlace) => void;
}) {
  const own = useRecentPlaces(4);
  const usual = own.length ? own : recent ?? [];
  const loading = state === 'loading';
  const has = state === 'ok' && !!place;
  const failed = isLocFailure(state);
  const showPicker = !!onPick && (failed || state === 'removed' || state === 'idle');

  let title = 'Lieu non enregistré';
  let note: string | undefined;
  if (loading) title = 'Localisation…';
  else if (has) title = placeTitle(place!) || 'Lieu enregistré';
  else if (state === 'off') note = 'Enregistrement du lieu désactivé dans les Réglages.';
  else if (state === 'removed') note = 'Cette dégustation sera enregistrée sans lieu.';

  return (
    <View style={[styles.card, has && styles.cardOk]} testID="location-capture">
      {!failed && (
        <View style={styles.top}>
          <View style={[styles.icon, has && { backgroundColor: colors.gold }]}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.gold} />
            ) : (
              <Ionicons name={has ? 'location' : 'location-outline'} size={20} color={has ? colors.onGold : colors.gold} />
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T variant="caption">Lieu de la dégustation</T>
            <Text style={styles.title} numberOfLines={2}>{title}</Text>
            {note && <T variant="small">{note}</T>}
            {!loading && (
              <View style={styles.actions}>
                <Action icon={has ? 'refresh' : 'locate'} label={has ? 'Actualiser' : 'Localiser'} onPress={onRefresh} />
                {has && <Action icon="close" label="Retirer" onPress={onRemove} />}
              </View>
            )}
          </View>
        </View>
      )}
      {failed && (
        <View style={{ gap: spacing.xs }}>
          <T variant="caption">Lieu de la dégustation</T>
          <LocationHelp state={state} onLocate={onRefresh} bare />
        </View>
      )}
      {showPicker && <PlacePicker recent={usual} onPick={onPick!} title={failed ? 'Ou choisissez le lieu' : 'Lieux habituels'} />}
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: 'refresh' | 'close' | 'locate'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={14} color={colors.gold} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardOk: { borderColor: colors.goldDeep, backgroundColor: '#1F1A13' },
  top: { flexDirection: 'row', gap: spacing.md },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  actionText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
});
