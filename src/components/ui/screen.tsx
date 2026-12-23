import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';
import { colors, spacing, TAB_BAR_CLEARANCE } from '@/theme';

import { IconButton, T } from './primitives';

/**
 * Standard page container: dark background, safe-area aware, scrollable.
 * `tabs` adds bottom clearance for the floating tab bar.
 */
export function Screen({
  children,
  scroll = true,
  tabs = false,
  header,
  contentStyle,
  ...rest
}: {
  children: ReactNode;
  scroll?: boolean;
  tabs?: boolean;
  header?: ReactNode;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
} & Omit<ScrollViewProps, 'children'>) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  // Desktop: no bottom tab bar (sidebar instead), full width with ~1 cm gutters.
  const bottom = (tabs && !desktop ? TAB_BAR_CLEARANCE : spacing.xxxl) + insets.bottom;
  const wide = desktop ? styles.contentDesktop : null;
  return (
    <View style={[styles.root, { paddingTop: header ? 0 : insets.top }]}>
      {header}
      {scroll ? (
        <ScrollView
          {...rest}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, wide, { paddingBottom: bottom }, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, wide, { flex: 1, paddingBottom: 0 }]}>{children}</View>
      )}
    </View>
  );
}

/** Top bar for pushed screens: back button, centered serif title, optional right action. */
export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  return (
    <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }, desktop && { paddingHorizontal: DESKTOP_GUTTER - 4 }]}>
      <IconButton
        icon="chevron-back"
        label="Retour"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      />
      <T variant="h3" numberOfLines={1} style={styles.topTitle}>
        {title ?? ''}
      </T>
      <View style={styles.topRight}>{right}</View>
    </View>
  );
}

/** Large serif page title used at the top of tab screens. */
export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  // Small phones: a slightly smaller serif so long French words never break mid-word.
  const narrow = useWindowDimensions().width < 380;
  return (
    <View style={styles.pageTitle}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="hero" style={narrow && styles.heroNarrow}>{title}</T>
        {subtitle && <T variant="small" style={{ marginTop: 2 }}>{subtitle}</T>}
      </View>
      {right && <View style={{ flexDirection: 'row', flexShrink: 0, gap: spacing.sm }}>{right}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  contentDesktop: { paddingHorizontal: DESKTOP_GUTTER, maxWidth: '100%', alignSelf: 'stretch' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
    backgroundColor: colors.bg,
  },
  topTitle: { flex: 1, minWidth: 0, textAlign: 'center' },
  heroNarrow: { fontSize: 31, lineHeight: 35, letterSpacing: -0.6 },
  topRight: { minWidth: 40, flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  pageTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
});
