import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconGlyph } from '@/components/icons';
import { tap } from '@/components/ui';
import { Glass } from '@/components/ui/glass';
import { SIDEBAR_W, useIsDesktop } from '@/lib/layout';
import { useStockAlerts } from '@/lib/alerts';
import { useStore } from '@/store';
import { colors, fonts, gradients, radius, shadow } from '@/theme';

/** Below this width (iPhone SE 1st gen, small Androids) the phone bar tightens up. */
const NARROW_MAX = 350;

const TABS: { name: string; href: '/' | '/discover' | '/cellar' | '/journal'; icon: IconGlyph; label: string }[] = [
  { name: 'index', href: '/', icon: 'home', label: 'Accueil' },
  { name: 'discover', href: '/discover', icon: 'compass', label: 'Découvrir' },
  { name: 'cellar', href: '/cellar', icon: 'humidor', label: 'Ma cave' },
  { name: 'journal', href: '/journal', icon: 'journal', label: 'Journal' },
];

/**
 * Navigation.
 * - Phone: floating glass tab bar, 4 places + central "+".
 * - Desktop (web ≥ 900 px): glass sidebar on the left; content uses the full width.
 *
 * expo-router/ui rule: TabList must be a DIRECT child of Tabs, and every TabTrigger a
 * DIRECT child of TabList (other children such as buttons are allowed alongside).
 */
export default function TabsLayout() {
  const onboarded = useStore((s) => s.settings.onboarded);
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const narrow = useWindowDimensions().width < NARROW_MAX;
  if (!onboarded) return <Redirect href="/onboarding" />;

  if (desktop) {
    return (
      <Tabs style={{ flex: 1, backgroundColor: colors.bg }}>
        {/* Ambient warm light behind the glass sidebar */}
        <View pointerEvents="none" style={styles.ambient}>
          <View style={[styles.orb, { backgroundColor: colors.gold, top: -120, left: -80, opacity: 0.16 }]} />
          <View style={[styles.orb, { backgroundColor: colors.ember, top: 380, left: 40, opacity: 0.1 }]} />
        </View>
        <TabSlot style={{ flex: 1, marginLeft: SIDEBAR_W + 16 }} />
        <TabList asChild>
          <View style={styles.sidebar}>
            <Glass radius={30} />
            <View style={styles.brandRow}>
              <View style={styles.brandMark}>
                <LinearGradient colors={gradients.brass} style={StyleSheet.absoluteFill} />
                <View style={styles.layer}>
                  <Icon name="cigar" size={20} color={colors.onGold} fillOpacity={0.35} strokeWidth={1.9} />
                </View>
              </View>
              <Text style={styles.brand}>Vitola</Text>
            </View>
            <Text style={styles.sideCaption}>Navigation</Text>
            {TABS.map((t) => (
              <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
                <SideItem icon={t.icon} label={t.label} />
              </TabTrigger>
            ))}
            <SideActions />
          </View>
        </TabList>
      </Tabs>
    );
  }

  return (
    <Tabs style={{ flex: 1, backgroundColor: colors.bg }}>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <View style={StyleSheet.flatten([styles.bar, shadow, narrow && styles.barNarrow, { bottom: Math.max(insets.bottom, 12) }])}>
          {/* iPhone-style glass: Liquid Glass on iOS 26, system blur elsewhere, backdrop-filter on web. */}
          <Glass radius={35} />
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="home" label="Accueil" />
          </TabTrigger>
          <TabTrigger name="discover" href="/discover" asChild>
            <TabButton icon="compass" label="Découvrir" />
          </TabTrigger>
          <AddButton />
          <TabTrigger name="cellar" href="/cellar" asChild>
            <TabButton icon="humidor" label="Ma cave" />
          </TabTrigger>
          <TabTrigger name="journal" href="/journal" asChild>
            <TabButton icon="journal" label="Journal" />
          </TabTrigger>
        </View>
      </TabList>
    </Tabs>
  );
}

type TriggerChildProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconGlyph; label: string };

type PressState = { pressed: boolean; hovered?: boolean };

/* ------------------------------------------------------------------ phone */

function TabButton({ icon, label, isFocused, onPress, ...rest }: TriggerChildProps) {
  const narrow = useWindowDimensions().width < NARROW_MAX;
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}>
      <View style={[styles.iconWrap, narrow && { width: 40 }, isFocused && styles.iconWrapActive]}>
        <Icon name={icon} size={22} color={isFocused ? colors.gold : colors.textMuted} active={isFocused} />
      </View>
      <Text style={[styles.label, isFocused && styles.labelActive, narrow && styles.labelNarrow]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function AddButton() {
  const narrow = useWindowDimensions().width < NARROW_MAX;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ajouter"
      onPress={() => {
        tap();
        router.push('/add');
      }}
      style={({ pressed }) => [styles.add, narrow && styles.addNarrow, pressed && { transform: [{ scale: 0.94 }] }]}>
      <LinearGradient colors={gradients.brass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* Wrapped so the glyph paints above the absolutely-positioned gradient (web stacking). */}
      <View style={styles.layer}>
        <Icon name="plus" size={26} color={colors.onGold} strokeWidth={2.4} />
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ desktop */

function SideItem({ icon, label, isFocused, onPress, ...rest }: TriggerChildProps) {
  return (
    <Pressable
      {...rest}
      onPress={(e) => onPress?.(e)}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={(s) => {
        const { pressed, hovered } = s as PressState;
        return [styles.sideItem, hovered && !isFocused && styles.sideItemHover, isFocused && styles.sideItemActive, pressed && { opacity: 0.75 }];
      }}>
      <Icon name={icon} size={22} color={isFocused ? colors.gold : colors.textMuted} active={isFocused} />
      <Text style={[styles.sideLabel, isFocused && styles.sideLabelActive]}>{label}</Text>
      {isFocused && <View style={styles.sideDot} />}
    </Pressable>
  );
}

function SideActions() {
  const favCount = useStore((s) => s.lists.favorites.length);
  const { triggered } = useStockAlerts();
  const openFrame = () => {
    if (Platform.OS !== 'web') return;
    window.sessionStorage.setItem('vitola-frame', '1');
    window.location.reload();
  };
  return (
    <View style={styles.sideFooter}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/scan')}
        style={({ pressed }) => [styles.sideCta, pressed && { opacity: 0.85 }]}>
        <LinearGradient colors={gradients.brass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.layer, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <Icon name="scan" size={20} color={colors.onGold} fillOpacity={0.3} strokeWidth={2} />
          <Text style={styles.sideCtaText}>Scanner un cigare</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.sideGhost, pressed && { opacity: 0.8 }]}>
        <Icon name="add" size={20} color={colors.text} />
        <Text style={styles.sideGhostText}>Ajouter…</Text>
      </Pressable>
      <View style={styles.sideSep} />
      <SideLink icon="heart" label="Favoris" count={favCount} onPress={() => router.push('/favorites')} />
      <SideLink icon="bell" label="Alertes" count={triggered.length} hot onPress={() => router.push('/alerts')} />
      <SideLink icon="cutter" label="Outils" onPress={() => router.push('/tools')} />
      <SideLink icon="sliders" label="Réglages" onPress={() => router.push('/settings')} />
      <SideLink icon="phone" label="Aperçu iPhone" onPress={openFrame} />
    </View>
  );
}

function SideLink({
  icon,
  label,
  count = 0,
  hot,
  onPress,
}: {
  icon: IconGlyph;
  label: string;
  /** Optional counter on the right; `hot` paints it ember (alerts). */
  count?: number;
  hot?: boolean;
  onPress: () => void;
}) {
  const lit = hot && count > 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(s) => {
        const { pressed, hovered } = s as PressState;
        return [styles.sideLink, hovered && styles.sideItemHover, pressed && { opacity: 0.7 }];
      }}>
      <Icon name={icon} size={19} color={lit ? colors.ember : colors.textMuted} fillOpacity={lit ? 0.3 : 0} />
      <Text style={[styles.sideLinkText, { flex: 1 }]} numberOfLines={1}>{label}</Text>
      {count > 0 && (
        <View style={[styles.sideCount, lit && { backgroundColor: colors.ember }]}>
          <Text style={[styles.sideCountText, lit && { color: '#fff' }]}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ styles */

const styles = StyleSheet.create({
  // phone bar
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    marginHorizontal: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 480,
    height: 70,
    borderRadius: 35, borderCurve: 'continuous',
    paddingHorizontal: 8,
    backgroundColor: 'transparent',
  },
  barNarrow: { left: 8, right: 8, paddingHorizontal: 4 },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 2, height: '100%' },
  tabPressed: { opacity: 0.55, transform: [{ scale: 0.94 }] },
  iconWrap: { width: 46, height: 30, borderRadius: 15, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: 'rgba(230,186,108,0.16)' },
  label: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.textMuted },
  labelActive: { color: colors.gold, fontFamily: fonts.bold },
  labelNarrow: { fontSize: 9.5, letterSpacing: -0.1 },
  addNarrow: { width: 50, height: 50, borderRadius: 17, borderCurve: 'continuous', marginHorizontal: 3 },
  add: {
    width: 54,
    height: 54,
    borderRadius: 19, borderCurve: 'continuous',
    marginHorizontal: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  layer: { position: 'relative', zIndex: 1 },

  // desktop
  ambient: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  orb: { position: 'absolute', width: 420, height: 420, borderRadius: 210, filter: 'blur(60px)' } as object,
  sidebar: {
    position: 'absolute',
    top: 16,
    bottom: 16,
    left: 16,
    width: SIDEBAR_W,
    // TabList defaults to a row: force the vertical sidebar layout.
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    borderRadius: 30, borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 16,
    gap: 4,
    ...shadow,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, marginBottom: 26 },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12, borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.6, color: colors.text },
  sideCaption: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.textFaint,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: radius.md, borderCurve: 'continuous',
  },
  sideItemHover: { backgroundColor: 'rgba(255,240,220,0.05)' },
  sideItemActive: { backgroundColor: 'rgba(230,186,108,0.13)' },
  sideLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted, flex: 1 },
  sideLabelActive: { color: colors.text, fontFamily: fonts.bold },
  sideDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  sideFooter: { marginTop: 'auto', gap: 6 },
  sideCta: {
    height: 48,
    borderRadius: radius.md, borderCurve: 'continuous',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sideCtaText: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.onGold },
  sideGhost: {
    height: 44,
    borderRadius: radius.md, borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,240,220,0.1)',
    backgroundColor: 'rgba(255,240,220,0.04)',
  },
  sideGhostText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  sideSep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,240,220,0.1)', marginVertical: 8 },
  sideLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: radius.sm, borderCurve: 'continuous',
  },
  sideCount: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,240,220,0.08)',
  },
  sideCountText: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 14, color: colors.textMuted },
  sideLinkText: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
});
