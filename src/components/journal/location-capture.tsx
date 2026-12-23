import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { T, tap } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { GeoPlace } from '@/types';

export type CaptureState = 'idle' | 'loading' | 'ok' | 'denied' | 'unavailable' | 'removed' | 'off';

/** Location card of the tasting form: spinner → place, with refresh / remove. */
export function LocationCapture({
  state,
  place,
  onRefresh,
  onRemove,
}: {
  state: CaptureState;
  place?: GeoPlace | null;
  onRefresh: () => void;
  onRemove: () => void;
}) {
  const loading = state === 'loading';
  const has = state === 'ok' && !!place;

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
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg, marginTop: spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  actionText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
});
