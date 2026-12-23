import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';
import { spacing } from '@/theme';

import { Glass } from './glass';

/**
 * Sticky toolbar (search / categories / sort) that stays pinned at the top while the list
 * scrolls, on a frosted-glass background. Use it as a DIRECT child of <Screen> and pass its
 * child index to `stickyHeaderIndices`, e.g.
 *
 *   <Screen tabs stickyHeaderIndices={[1]}>
 *     <PageTitle ... />          // index 0 scrolls away
 *     <StickyBar>...</StickyBar> // index 1 sticks
 *     ...list
 *   </Screen>
 *
 * It bleeds over the Screen's horizontal padding so the glass spans edge to edge.
 */
export function StickyBar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const desktop = useIsDesktop();
  const g = desktop ? DESKTOP_GUTTER : spacing.xl;
  return (
    <View style={[styles.wrap, { marginHorizontal: -g }]}>
      <Glass strong rim={false} />
      <View style={[styles.inner, { paddingHorizontal: g }, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: -spacing.xl, zIndex: 10 },
  inner: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, gap: spacing.sm },
});
