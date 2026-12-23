import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { colors, fonts, radius, spacing } from '@/theme';

/** Unknown URL → never a dead end: one tap back home. */
export default function NotFound() {
  return (
    <View style={styles.wrap}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.icon}>
        <Icon name="compass" size={34} color={colors.gold} />
      </View>
      <Text style={styles.title}>Page introuvable</Text>
      <Text style={styles.body}>Ce lien ne mène nulle part. Revenez à l’accueil pour continuer.</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retour à l’accueil"
        onPress={() => router.replace('/')}
        style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}>
        <Icon name="home" size={18} color={colors.onGold} />
        <Text style={styles.ctaTxt}>Retour à l’accueil</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  icon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.text, textAlign: 'center' },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.textMuted, textAlign: 'center', maxWidth: 320 },
  cta: {
    marginTop: spacing.md,
    height: 50,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ctaTxt: { fontFamily: fonts.bold, fontSize: 15, color: colors.onGold },
});
