import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { backOr, browse } from '@/components/discover';
import { Banner, Card, Screen, SectionHeader, T, TopBar, tap } from '@/components/ui';
import { ringFeel, ringToMm } from '@/data/guides';
import { colors, fonts, spacing, wrapperColors } from '@/theme';

/** ~160 dp per physical inch is the Android baseline (iOS is ~163 pt): good default, user can calibrate. */
const DEFAULT_PPI = 160;
const CARD_IN = 3.37; // ISO/IEC 7810 ID-1 (bank card) width: 85.6 mm
const RINGS = [32, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 64];
const KEY = 'vitola.ringgauge.ppi';

const store = (globalThis as { localStorage?: Storage }).localStorage;
const loadPpi = () => {
  const v = Number(store?.getItem(KEY));
  return v >= 90 && v <= 260 ? v : DEFAULT_PPI;
};

export default function RingGauge() {
  const [ppi, setPpiState] = useState(loadPpi);
  const [sel, setSel] = useState<number | null>(null);
  const setPpi = (v: number) => {
    const x = Math.max(90, Math.min(260, Math.round(v)));
    setPpiState(x);
    try {
      store?.setItem(KEY, String(x));
    } catch {
      // storage unavailable: keep in memory
    }
  };

  return (
    <Screen header={<TopBar title="Jauge de diamètre" onBack={backOr('/tools')} />}>
      <View style={{ gap: 4, marginTop: spacing.md }}>
        <T variant="h1">Mesurez votre cigare</T>
        <T variant="bodyMuted">
          Posez le cigare à plat sur l’écran : la bande qui a exactement la même épaisseur donne son ring gauge (1/64ᵉ de pouce).
        </T>
      </View>

      <SectionHeader title="1 · Calibrer (une fois)" />
      <Card style={{ gap: spacing.md }}>
        <T variant="small">Posez une carte bancaire sur le rectangle et ajustez jusqu’à ce que les largeurs coïncident.</T>
        <View style={[styles.cardRef, { width: CARD_IN * ppi, height: CARD_IN * ppi * 0.63 }]}>
          <Ionicons name="card-outline" size={22} color={colors.gold} />
          <Text style={styles.cardText}>85,6 mm</Text>
        </View>
        <View style={styles.stepper}>
          <Step icon="remove" label="Réduire" onPress={() => setPpi(ppi - 2)} />
          <Pressable onPress={() => setPpi(DEFAULT_PPI)} accessibilityRole="button" accessibilityLabel="Réinitialiser la calibration" style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.ppi}>{ppi} pts / pouce</Text>
            <T variant="small" style={{ fontSize: 11 }}>{ppi === DEFAULT_PPI ? 'Valeur par défaut' : 'Toucher pour réinitialiser'}</T>
          </Pressable>
          <Step icon="add" label="Agrandir" onPress={() => setPpi(ppi + 2)} />
        </View>
      </Card>

      <SectionHeader title="2 · Mesurer" />
      {sel != null && (
        <View style={{ marginBottom: spacing.md }}>
          <Banner icon="checkmark-circle" tone="success" text={`Ring ${sel} · ${ringToMm(sel).toFixed(1).replace('.', ',')} mm — ${ringFeel(sel)}`} />
        </View>
      )}
      <View style={styles.ruler}>
        {RINGS.map((r) => {
          const h = (r / 64) * ppi;
          const on = sel === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityLabel={`Ring ${r}`}
              onPress={() => {
                tap();
                setSel(on ? null : r);
              }}
              style={[styles.strip, { height: h }, on && styles.stripOn]}>
              <Text style={[styles.ring, on && { color: colors.onGold }]}>{r}</Text>
              <Text style={[styles.mm, on && { color: colors.onGold }]}>{ringToMm(r).toFixed(1).replace('.', ',')} mm</Text>
            </Pressable>
          );
        })}
      </View>
      {sel != null && (
        <Card style={{ marginTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }} onPress={() => browse({ all: '1' })}>
          <Ionicons name="search" size={18} color={colors.gold} />
          <T variant="label" style={{ flex: 1 }}>Retrouver ce cigare dans le catalogue</T>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </Card>
      )}
    </Screen>
  );
}

function Step({ icon, label, onPress }: { icon: 'add' | 'remove'; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardRef: {
    maxWidth: '100%',
    alignSelf: 'flex-start',
    borderRadius: 10, borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.gold,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  cardText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: 48, height: 48, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  ppi: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  ruler: { gap: 6, marginHorizontal: -spacing.xl },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    backgroundColor: wrapperColors.Colorado + 'AA',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.gold,
  },
  stripOn: { backgroundColor: colors.gold },
  ring: { fontFamily: fonts.display, fontSize: 18, color: colors.text, minWidth: 28 },
  mm: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
});
