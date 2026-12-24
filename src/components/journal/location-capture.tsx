import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, T, tap } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { GeoPlace } from '@/types';

import { placeShort } from './meta';

export type CaptureState = 'idle' | 'loading' | 'ok' | 'denied' | 'unavailable' | 'removed' | 'off';

/**
 * Location card of the tasting form: spinner → place, with refresh / remove.
 * When the GPS fails (indoors, lounge, cellar), the usual places are offered as one-tap chips.
 */
export function LocationCapture({
  state,
  place,
  onRefresh,
  onRemove,
  recent = [],
  onPick,
}: {
  state: CaptureState;
  place?: GeoPlace | null;
  onRefresh: () => void;
  onRemove: () => void;
  recent?: GeoPlace[];
  onPick?: (p: GeoPlace) => void;
}) {
  const loading = state === 'loading';
  const has = state === 'ok' && !!place;
  const showRecent = !!onPick && recent.length > 0 && (state === 'denied' || state === 'unavailable' || state === 'removed' || state === 'idle');

  let title = 'Lieu non enregistré';
  let note: string | undefined;
  if (loading) title = 'Localisation…';
  else if (has) title = place!.label ?? `${place!.latitude.toFixed(4)}, ${place!.longitude.toFixed(4)}`;
  else if (state === 'denied') note = "Autorisation refusée. Activez la localisation pour Vitola dans les réglages de l'appareil.";
  else if (state === 'unavailable') note = 'Position introuvable pour le moment. Réessayez à l’extérieur ou plus tard.';
  else if (state === 'off') note = 'Enregistrement du lieu désactivé dans les Réglages.';
  else if (state === 'removed') note = 'Cette dégustation sera enregistrée sans lieu.';

  return (
    <View style={[styles.card, has && styles.cardOk]}>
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
            <Action icon="refresh" label={has ? 'Actualiser' : 'Localiser'} onPress={onRefresh} />
            {has && <Action icon="close" label="Retirer" onPress={onRemove} />}
          </View>
        )}
        {showRecent && (
          <View style={styles.recent}>
            <T variant="small">Lieux habituels</T>
            <View style={styles.chips}>
              {recent.map((p) => (
                <Chip key={placeShort(p)} label={placeShort(p)} icon="location-outline" onPress={() => onPick!(p)} />
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function Action({ icon, label, onPress }: { icon: 'refresh' | 'close'; label: string; onPress: () => void }) {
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
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  cardOk: { borderColor: colors.goldDeep, backgroundColor: '#1F1A13' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  recent: { gap: spacing.sm, marginTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
});
