import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T, tap, type IconName } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

/** Quick-action sheet opened by the central "+" button. One tap to every creation flow. */
const ACTIONS: { icon: IconName; title: string; body: string; href: '/scan' | '/log/new' | '/item/new' | '/humidor/new' | '/finder' }[] = [
  { icon: 'scan', title: 'Scanner un cigare', body: "Photo de la bague : l'IA remplit toute la fiche", href: '/scan' },
  { icon: 'flame', title: 'Noter une dégustation', body: 'Notes, saveurs et lieu enregistrés', href: '/log/new' },
  { icon: 'add-circle', title: 'Ajouter un cigare à ma cave', body: 'Depuis le catalogue ou manuellement', href: '/item/new' },
  { icon: 'cube', title: 'Nouvel humidor', body: 'Suivez humidité et température', href: '/humidor/new' },
  { icon: 'sparkles', title: 'Trouver mon cigare idéal', body: 'Recommandation en 4 étapes', href: '/finder' },
];

export default function AddSheet() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Fermer" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.handle} />
        <T variant="h2" style={{ marginBottom: spacing.lg }}>Que voulez-vous faire ?</T>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.href}
            onPress={() => {
              tap();
              // Swap the sheet for the destination in one navigation (no back()+timer race):
              // the stack becomes [tabs, destination], so "Retour" lands back on the tabs.
              router.replace(a.href);
            }}
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
            <View style={styles.icon}>
              <Ionicons name={a.icon} size={22} color={colors.gold} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title}>{a.title}</Text>
              <Text style={styles.body}>{a.body}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl + 6,
    borderTopRightRadius: radius.xl + 6,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, borderCurve: 'continuous', backgroundColor: colors.borderStrong, marginBottom: spacing.lg },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  icon: { flexShrink: 0, width: 46, height: 46, borderRadius: 23, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
});
