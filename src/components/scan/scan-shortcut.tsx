import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { Icon } from '@/components/icons';
import { tap } from '@/components/ui';
import { colors } from '@/theme';

/** One-tap jump to the scanner, placed in every search field that lists cigars. */
export function ScanShortcut({ size = 20 }: { size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scanner un cigare"
      hitSlop={10}
      onPress={() => {
        tap();
        router.push('/scan');
      }}
      style={({ pressed }) => [{ position: 'relative', zIndex: 1, flexShrink: 0, paddingLeft: 4 }, pressed && { opacity: 0.6 }]}>
      <Icon name="scan" size={size} color={colors.gold} />
    </Pressable>
  );
}
