import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Measure, WalletPill } from '@/components/wallet-pill';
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
  fullBleed = false,
  overlay,
  ...rest
}: {
  children: ReactNode;
  scroll?: boolean;
  tabs?: boolean;
  header?: ReactNode;
  /** Content starts under the status bar (for an edge-to-edge CinemaHero). */
  fullBleed?: boolean;
  /** Fixed on screen above the scrolling content (e.g. a back pill that stays visible). */
  overlay?: ReactNode;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
} & Omit<ScrollViewProps, 'children'>) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  // Desktop: no bottom tab bar (sidebar instead), full width with ~1 cm gutters.
  const bottom = (tabs && !desktop ? TAB_BAR_CLEARANCE : spacing.xxxl) + insets.bottom;
  const wide = desktop ? styles.contentDesktop : null;
  return (
    <View style={[styles.root, { paddingTop: header || fullBleed ? 0 : insets.top }]}>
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
      {overlay}
    </View>
  );
}

const w = (set: (n: number) => void) => (e: LayoutChangeEvent) => set(Math.ceil(e.nativeEvent.layout.width));

/**
 * Top bar for pushed screens: back button, centered serif title, portfolio pill, optional
 * right actions. The pill takes only the room the title doesn't need (full → compact →
 * icon → hidden), so it never truncates the title.
 */
export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const [barW, setBarW] = useState(0);
  const [titleW, setTitleW] = useState(0);
  const [rightW, setRightW] = useState(0);
  const padH = desktop ? DESKTOP_GUTTER - 4 : spacing.lg;
  // back (40) + gap · title · gap · [pill · gap(8)] · right
  const budget = barW ? barW - padH * 2 - 40 - spacing.md - titleW - spacing.md - (right ? rightW + spacing.sm : 0) - 4 : -1;
  return (
    <View
      onLayout={w(setBarW)}
      style={[styles.topBar, { paddingTop: insets.top + spacing.sm }, desktop && { paddingHorizontal: padH }]}>
      <IconButton
        icon="chevron-back"
        label="Retour"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      />
      <T variant="h3" numberOfLines={1} style={styles.topTitle}>
        {title ?? ''}
      </T>
      {!!title && (
        <Measure onWidth={setTitleW}>
          <T variant="h3">{title}</T>
        </Measure>
      )}
      <View style={styles.topRight}>
        <WalletPill budget={budget} />
        {right && (
          <View onLayout={w(setRightW)} style={styles.topActions}>
            {right}
          </View>
        )}
      </View>
    </View>
  );
}

/** Large page title at the top of tab screens. Title only: `subtitle` is accepted but not shown (kept clean). */
export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  // Small phones: a slightly smaller serif so long French words never break mid-word.
  const narrow = useWindowDimensions().width < 380;
  const [rowW, setRowW] = useState(0);
  const [titleW, setTitleW] = useState(0);
  const [rightW, setRightW] = useState(0);
  const budget = rowW && titleW ? rowW - titleW - spacing.md - (right ? rightW + spacing.sm : 0) - 2 : -1;
  return (
    <View style={styles.pageTitle} onLayout={w(setRowW)}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="hero" style={narrow && styles.heroNarrow}>{title}</T>
      </View>
      <Measure onWidth={setTitleW}>
        <T variant="hero" style={narrow && styles.heroNarrow}>{title}</T>
      </Measure>
      <View style={styles.pageRight}>
        <WalletPill budget={budget} />
        {right && (
          <View onLayout={w(setRightW)} style={styles.topActions}>
            {right}
          </View>
        )}
      </View>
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
  topRight: { minWidth: 40, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pageRight: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, gap: spacing.sm },
  pageTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
});
