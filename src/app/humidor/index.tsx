import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, IconButton, Screen, T, TopBar } from '@/components/ui';
import { AMBIENCE_IMAGES } from '@/data/editorial-images';
import { QuickReading, staleLabel } from '@/components/cellar/quick-reading';
import { useSnackbar, type Snack } from '@/components/undo-snackbar';
import { isInRange, latestReading, stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Humidor, HumidorReading } from '@/types';

type HRow = { h: Humidor; count: number; reading?: HumidorReading; ok: boolean };

/** Humidor list (opened from the « Humidors » chip of Ma cave): readings, capacity, quick reading. */
export default function Humidors() {
  const humidors = useStore((s) => s.humidors);
  const readings = useStore((s) => s.readings);
  const items = useStore((s) => s.items);
  const snack = useSnackbar();

  const rows = useMemo<HRow[]>(
    () =>
      humidors.map((h) => {
        const reading = latestReading(readings, h.id);
        const count = items.filter((i) => i.humidorId === h.id).reduce((n, i) => n + stockOf(i), 0);
        return { h, count, reading, ok: isInRange(h, reading) };
      }),
    [humidors, readings, items],
  );

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={
          <TopBar
            title="Humidors"
            onBack={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'cave' } }))}
            right={<IconButton icon="add" tone="gold" label="Nouvel humidor" onPress={() => router.push('/humidor/new')} />}
          />
        }>
        {rows.length === 0 ? (
          <EmptyState
            icon="cube-outline"
            title="Aucun humidor"
            body="Suivez l’humidité de vos cigares."
            action="Nouvel humidor"
            onAction={() => router.push('/humidor/new')}
          />
        ) : (
          <View style={styles.grid}>
            {rows.map((r, idx) => (
              <HumidorCard key={r.h.id} row={r} index={idx} onSnack={snack.show} />
            ))}
          </View>
        )}
      </Screen>
      {snack.node}
    </View>
  );
}

const HumidorCard = memo(function HumidorCard({ row, index, onSnack }: { row: HRow; index: number; onSnack: (s: Snack) => void }) {
  const { h, count, reading, ok } = row;
  const [quick, setQuick] = useState(false);
  const tone = !reading ? colors.textFaint : ok ? colors.success : colors.ember;
  const fill = h.capacity > 0 ? Math.min(1, count / h.capacity) : 0;
  const stale = staleLabel(reading);
  // Only a problem is worth words: out of range, stale or never measured. In range = a green dot.
  const warn = !reading ? 'Jamais relevé' : stale ?? (!ok ? 'Hors plage' : undefined);
  return (
    <Card padded={false} style={styles.card}>
      {/* Own photo, else the ambience image, always under a strong dark gradient: the text stands out. */}
      <Image
        source={h.photoUri ? { uri: h.photoUri } : AMBIENCE_IMAGES.humidors[index % AMBIENCE_IMAGES.humidors.length]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={0}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.72)', 'rgba(0,0,0,0.85)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir ${h.name}${reading ? `, ${reading.humidity} % d’humidité, ${ok ? 'dans la plage' : 'hors plage'}` : ''}`}
        onPress={() => router.push({ pathname: '/humidor/[id]', params: { id: h.id } })}
        style={({ pressed }) => [styles.hBody, pressed && { opacity: 0.85 }]}>
        <View style={styles.hHead}>
          <View style={[styles.dot, { backgroundColor: tone }]} />
          <T variant="h3" numberOfLines={2} style={{ flex: 1, minWidth: 0 }}>{h.name}</T>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </View>
        <View style={styles.hMetrics}>
          <Metric icon="water-outline" value={reading ? `${reading.humidity}%` : '—'} label="Humidité" />
          <Metric icon="thermometer-outline" value={reading ? `${reading.temperature}°C` : '—'} label="Température" />
        </View>
        <View style={styles.capacityRow}>
          <View style={styles.capacityTrack}>
            <View style={[styles.capacityFill, { width: `${fill * 100}%` }]} />
          </View>
          <Text style={styles.capacityText} accessibilityLabel={`${count} cigares sur ${h.capacity}`}>
            {count}/{h.capacity}
          </Text>
        </View>
      </Pressable>
      <View style={styles.hFoot}>
        {quick ? (
          <QuickReading
            humidor={h}
            onCancel={() => setQuick(false)}
            onSaved={(id, values) => {
              setQuick(false);
              onSnack({
                text: `${h.name} · ${values}`,
                action: id ? { label: 'Annuler', icon: 'undo', onPress: () => useStore.getState().removeReading(id) } : undefined,
              });
            }}
          />
        ) : (
          <View style={styles.hFootRow}>
            <Text style={[styles.hFootText, !!warn && { color: colors.ember }]} numberOfLines={1}>
              {warn ?? ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Relevé rapide pour ${h.name}`}
              hitSlop={6}
              onPress={() => setQuick(true)}
              style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}>
              <Ionicons name="water" size={14} color={colors.gold} />
              <Text style={styles.quickText}>Relevé</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Card>
  );
});

function Metric({ icon, value, label }: { icon: 'water-outline' | 'thermometer-outline'; value: string; label: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }} accessibilityLabel={`${label} ${value}`}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={styles.metricValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.lg, marginTop: spacing.md },
  // Photo + gradient cover the whole card (body and « Relevé » row): no coffee band underneath.
  card: { overflow: 'hidden', backgroundColor: '#000' },
  hBody: { padding: spacing.xl, paddingBottom: spacing.lg, gap: spacing.lg, overflow: 'hidden' },
  hHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  hMetrics: { flexDirection: 'row', alignItems: 'center' },
  metricValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.text },
  capacityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  capacityTrack: { flex: 1, height: 3, borderRadius: 2, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  capacityFill: { height: '100%', backgroundColor: colors.gold, borderRadius: 2 },
  capacityText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  hFoot: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  hFootRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hFootText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  quickText: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold },
});
