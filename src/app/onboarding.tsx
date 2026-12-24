import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, CigarArt, T, type IconName } from '@/components/ui';
import { useStore } from '@/store';
import { colors, radius, spacing } from '@/theme';

const SLIDES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'file-tray-stacked',
    title: 'Votre cave,\nenfin maîtrisée',
    body: 'Chaque cigare, chaque lot, son temps de repos et sa valeur. Vos humidors sous contrôle.',
  },
  {
    icon: 'flame',
    title: 'Chaque dégustation\nmérite un souvenir',
    body: 'Notez saveurs, tirage et combustion. Le lieu est enregistré automatiquement.',
  },
  {
    icon: 'sparkles',
    title: 'Le bon cigare,\nau bon moment',
    body: "Selon votre temps et votre humeur, Vitola choisit dans votre cave ou vous fait découvrir.",
  },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const tight = useWindowDimensions().width < 360;
  const [i, setI] = useState(0);
  const updateSettings = useStore((s) => s.updateSettings);
  const loadDemo = useStore((s) => s.loadDemo);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  const finish = (demo: boolean) => {
    if (demo) loadDemo();
    else updateSettings({ onboarded: true });
    router.replace('/');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}>
      <LinearGradient colors={['#2A1F14', colors.bg]} style={StyleSheet.absoluteFill} />
      <View style={styles.brand}>
        <T variant="h2" style={{ color: colors.gold }}>Vitola</T>
        {!last && (
          <Button label="Passer" variant="ghost" size="sm" onPress={() => setI(SLIDES.length - 1)} />
        )}
      </View>

      <Pressable style={styles.hero} onPress={() => setI((i + 1) % SLIDES.length)} accessibilityLabel="Écran suivant">
        <View style={{ transform: [{ rotate: '-14deg' }] }}>
          <CigarArt shade={i === 0 ? 'Colorado' : i === 1 ? 'Maduro' : 'Claro'} width={260} />
        </View>
        <View style={styles.badge}>
          <Ionicons name={s.icon} size={26} color={colors.gold} />
        </View>
      </Pressable>

      <View style={{ gap: spacing.md }}>
        <T variant="hero">{s.title}</T>
        <T variant="bodyMuted" style={{ fontSize: 16, lineHeight: 24 }}>{s.body}</T>
      </View>

      <View style={styles.dotsRow}>
        <View style={styles.dots}>
          {SLIDES.map((_, k) => (
            <Pressable key={k} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Écran ${k + 1}`} onPress={() => setI(k)}>
              <View style={[styles.dot, k === i && styles.dotActive]} />
            </Pressable>
          ))}
        </View>
        {!last && <Button label="Suivant" variant="ghost" size="sm" icon="arrow-forward" onPress={() => setI(i + 1)} />}
      </View>

      {/* Lazy-friendly: the two exits are available on every slide (1 tap to the app). */}
      <View style={{ gap: spacing.sm }}>
        <Button label={tight ? 'Explorer la démo' : 'Explorer avec des exemples'} size="lg" icon="sparkles" onPress={() => finish(true)} />
        <Button label="Partir d’une cave vide" size="lg" variant="secondary" onPress={() => finish(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between', backgroundColor: colors.bg },
  brand: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  hero: { alignItems: 'center', justifyContent: 'center', flex: 1, maxHeight: 320 },
  badge: {
    position: 'absolute', bottom: 20, right: 40, width: 56, height: 56, borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center',
  },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.lg, minHeight: 38 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, borderCurve: 'continuous', backgroundColor: colors.borderStrong },
  dotActive: { width: 24, backgroundColor: colors.gold },
});
