import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { tap } from '@/components/ui/primitives';
import { colors, fonts, spacing } from '@/theme';

/** "Voir plus de détails" / "Voir moins" — keeps detail pages to the essentials until asked. */
export function MoreToggle({ open, onToggle, label = 'Voir plus de détails' }: { open: boolean; onToggle: () => void; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => {
        tap();
        onToggle();
      }}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.75 }]}>
      <Text style={styles.text}>{open ? 'Voir moins' : label}</Text>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.gold} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    marginTop: spacing.xl,
    height: 50,
    borderRadius: 25,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.35)',
    backgroundColor: 'rgba(230,186,108,0.08)',
  },
  text: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },
});
