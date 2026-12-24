import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageStep } from '@/components/language-step';
import { Button, T, type IconName } from '@/components/ui';
import { AMBIENCE_IMAGES } from '@/data/editorial-images';
import { Stagger } from '@/components/ui/stagger';
import { isAutomated } from '@/i18n/lang';
import { useStore } from '@/store';
import { colors, radius, spacing } from '@/theme';

const SLIDES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'file-tray-stacked',
    title: 'Votre cave,\nenfin maîtrisée',
    body: 'Stock, repos, valeur et humidors, au même endroit.',
  },
  {
    icon: 'flame',
    title: 'Chaque dégustation\nmérite un souvenir',
    body: 'Une note, quelques saveurs : 30 secondes.',
  },
  {
    icon: 'sparkles',
    title: 'Le bon cigare,\nau bon moment',
    body: 'Selon votre temps et votre humeur.',
  },
];

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tight = width < 360;
  const [i, setSlide] = useState(0);
  // Slide direction: content arrives from the right going forward, from the left going back.
  const [dir, setDir] = useState(0);
  const setI = (n: number) => {
    setDir(n >= i ? 1 : -1);
    setSlide(n);
  };
  const updateSettings = useStore((s) => s.updateSettings);
  const loadDemo = useStore((s) => s.loadDemo);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];
  // First launch: language step first (skipped once chosen, and in automated test browsers).
  const [langDone, setLangDone] = useState(() => useStore.getState().settings.language !== undefined || isAutomated());

  const finish = (demo: boolean) => {
    if (demo) loadDemo();
    else updateSettings({ onboarded: true });
    router.replace('/');
  };

  if (!langDone) return <LanguageStep onDone={() => setLangDone(true)} />;

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}>
      {/* Full-screen photo behind everything, darkened toward the bottom so the text stays readable. */}
      <Image source={AMBIENCE_IMAGES.portfolio} style={StyleSheet.absoluteFill} contentFit="cover" priority="high" transition={250} />
      <LinearGradient
        colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.75)', '#000000']}
        locations={[0, 0.3, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.brand}>
        <T variant="h2" style={{ color: colors.gold }}>Sea Cave</T>
        {!last && (
          <Button label="Passer" variant="ghost" size="sm" onPress={() => setI(SLIDES.length - 1)} />
        )}
      </View>

      <Stagger key={i} dir={dir} style={styles.slide}>
      <Pressable style={styles.badge} onPress={() => setI((i + 1) % SLIDES.length)} accessibilityLabel="Écran suivant">
        <Ionicons name={s.icon} size={26} color={colors.gold} />
      </Pressable>

      <View style={{ gap: spacing.md }}>
        <T variant="hero">{s.title}</T>
        <T variant="bodyMuted" style={{ fontSize: 16, lineHeight: 24 }}>{s.body}</T>
      </View>
      </Stagger>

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
  slide: { flex: 1, justifyContent: 'flex-end', gap: spacing.lg },
  badge: {
    width: 56, height: 56, borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center',
  },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.lg, minHeight: 38 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, borderCurve: 'continuous', backgroundColor: colors.borderStrong },
  dotActive: { width: 24, backgroundColor: colors.gold },
});
