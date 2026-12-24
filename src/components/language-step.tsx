import { AMBIENCE_IMAGES } from '@/data/editorial-images';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Button } from '@/components/ui';
import { Glass } from '@/components/ui/glass';
import { Reveal } from '@/components/ui/reveal';
import { deviceLang, type Lang } from '@/i18n/lang';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';

const CHOICES: { key: Lang; label: string; hint: string }[] = [
  { key: 'fr', label: 'Français', hint: 'Continuer en français' },
  { key: 'en', label: 'English', hint: 'Continue in English' },
];

/**
 * First launch: pick the UI language (preselected from the device). Tapping a choice switches
 * the whole app immediately; « Continuer » goes on to the onboarding slides.
 */
export function LanguageStep({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const updateSettings = useStore((s) => s.updateSettings);
  const stored = useStore((s) => s.settings.language);
  const [choice, setChoice] = useState<Lang>(stored ?? deviceLang());

  const pick = (l: Lang) => {
    setChoice(l);
    updateSettings({ language: l });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.xxxl, paddingBottom: insets.bottom + spacing.xl }]}>
      <Image source={AMBIENCE_IMAGES.portfolio} style={StyleSheet.absoluteFill} contentFit="cover" priority="high" />
      <LinearGradient
        colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.8)', '#000000']}
        locations={[0, 0.3, 0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>
        <Reveal index={0}>
          <Text style={styles.brand}>Sea Cave</Text>
        </Reveal>
        <Reveal index={1}>
          <Text style={styles.title}>Choisissez votre langue</Text>
          <Text style={styles.sub}>Langue · Language</Text>
        </Reveal>

        <View style={styles.choices} accessibilityRole="radiogroup">
          {CHOICES.map((c, i) => {
            const on = choice === c.key;
            return (
              <Reveal key={c.key} index={2 + i}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={c.label}
                  onPress={() => pick(c.key)}
                  style={[styles.choice, on && styles.choiceOn]}>
                  <Glass radius={radius.xl} strong={on} cheap />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    {/* Language names stay in their own language. */}
                    <Text style={[styles.choiceLabel, on && { color: colors.gold }]}>{c.label}</Text>
                    <Text style={styles.choiceHint}>{c.hint}</Text>
                  </View>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on && <Icon name="check" size={14} color={colors.bg} />}
                  </View>
                </Pressable>
              </Reveal>
            );
          })}
        </View>
      </View>

      {/* Never hidden behind an animation: this is the only way forward. */}
      <View style={styles.cta}>
        <Button
          label="Continuer"
          size="lg"
          icon="arrow-forward"
          onPress={() => {
            updateSettings({ language: choice });
            onDone();
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl, justifyContent: 'space-between', backgroundColor: colors.bg },
  inner: { gap: spacing.xl, width: '100%', maxWidth: 460, alignSelf: 'center' },
  cta: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  brand: { fontFamily: fonts.display, fontSize: 22, color: colors.gold, letterSpacing: -0.6 },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: -1, color: colors.text, marginTop: spacing.xxl },
  sub: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, marginTop: spacing.sm },
  choices: { gap: spacing.md, marginTop: spacing.lg },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 84,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  choiceOn: { borderColor: colors.gold },
  choiceLabel: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.6, color: colors.text },
  choiceHint: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.gold, borderColor: colors.gold },
});
