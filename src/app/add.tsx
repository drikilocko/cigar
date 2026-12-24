import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T, tap, type IconName } from '@/components/ui';
import { MotionModal } from '@/components/ui/motion-modal';
import { Stagger } from '@/components/ui/stagger';
import { colors, fonts, radius, spacing } from '@/theme';

/** Quick-action sheet opened by the central "+" button. One tap to every creation flow. */
const ACTIONS: { icon: IconName; title: string; href: '/scan' | '/log/new' | '/item/new' | '/humidor/new' | '/finder' }[] = [
  { icon: 'scan', title: 'Scanner un cigare', href: '/scan' },
  { icon: 'flame', title: 'Noter une dégustation', href: '/log/new' },
  { icon: 'add-circle', title: 'Ajouter à ma cave', href: '/item/new' },
  { icon: 'cube', title: 'Nouvel humidor', href: '/humidor/new' },
  { icon: 'sparkles', title: 'Trouver mon cigare idéal', href: '/finder' },
];

export default function AddSheet() {
  const insets = useSafeAreaInsets();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <MotionModal onClose={leave}>
      <View style={styles.root} pointerEvents="box-none">
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}>
          <View style={styles.handle} />
          <Stagger>
            <T variant="h2" style={{ marginBottom: spacing.md }}>Que voulez-vous faire ?</T>
            {ACTIONS.map((a) => (
              <Pressable
                key={a.href}
                accessibilityRole="button"
                accessibilityLabel={a.title}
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
                <Text style={styles.title}>{a.title}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </Pressable>
            ))}
          </Stagger>
        </View>
      </View>
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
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
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md + 2 },
  icon: { flexShrink: 0, width: 46, height: 46, borderRadius: 23, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
});
