import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconGlyph } from '@/components/icons';
import { tap } from '@/components/ui';
import { PhoneConnectSheet } from '@/components/phone-connect';
import { useWalletStats, WalletDelta, WalletDock, WalletDockContext, WalletSheet } from '@/components/wallet-pill';
import { Glass } from '@/components/ui/glass';
import { SIDEBAR_MARGIN, SIDEBAR_W, useIsDesktop, useSidebarCollapsed, useSidebarWidth } from '@/lib/layout';
import { useStockAlerts } from '@/lib/alerts';
import { badgeText, useStockBadge } from '@/lib/app-badge';
import { money } from '@/lib/format';
import { useStore } from '@/store';
import { colors, fonts, gradients, radius, shadow } from '@/theme';

/** Below this width (iPhone SE 1st gen, small Androids) the phone bar tightens up. */
const NARROW_MAX = 350;

/** Cigares = Ma cave + Explorer (one page, segmented). */
const TABS: { name: string; href: '/' | '/cigares' | '/journal'; icon: IconGlyph; label: string }[] = [
  { name: 'index', href: '/', icon: 'home', label: 'Accueil' },
  { name: 'cigares', href: '/cigares', icon: 'humidor', label: 'Cigares' },
  { name: 'journal', href: '/journal', icon: 'journal', label: 'Journal' },
];

/**
 * Navigation.
 * - Phone: floating glass tab bar: Accueil · Cigares · "+" · Scan · Journal (Scan opens the scanner).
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
  // Stock alerts → count bubble on "Cigares" (PWA app badge / title prefix: see StockToast, mounted at the root).
  const badge = useStockBadge();
  if (!onboarded) return <Redirect href="/onboarding" />;

  if (desktop) return <DesktopTabs badge={badge} />;

  return (
    <WalletDockContext.Provider value>
    <Tabs style={{ flex: 1, backgroundColor: colors.bg }} options={useWarmTabs()}>
      <TabSlot style={{ flex: 1 }} />
      {/* Portfolio pill: always visible, centred above the glass tab bar. */}
      <WalletDock bottom={Math.max(insets.bottom, 12) + 70 + 10} />
      <TabList asChild>
        <View nativeID="pt-tabbar" style={StyleSheet.flatten([styles.bar, shadow, narrow && styles.barNarrow, { bottom: Math.max(insets.bottom, 12) }])}>
          {/* iPhone-style glass: Liquid Glass on iOS 26, system blur elsewhere, backdrop-filter on web. */}
          <Glass radius={35} />
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="home" label="Accueil" />
          </TabTrigger>
          <TabTrigger name="cigares" href="/cigares" asChild>
            <TabButton icon="humidor" label="Cigares" badge={badge.count} badgeOut={badge.out} />
          </TabTrigger>
          <AddButton />
          <ScanButton />
          <TabTrigger name="journal" href="/journal" asChild>
            <TabButton icon="journal" label="Journal" />
          </TabTrigger>
        </View>
      </TabList>
    </Tabs>
    </WalletDockContext.Provider>
  );
}

type TriggerChildProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    icon: IconGlyph;
    label: string;
    /** Stock-alert count shown as a bubble (0 = hidden). */
    badge?: number;
    /** Any cigar sold out → red bubble instead of ember. */
    badgeOut?: boolean;
  };

const a11yLabel = (label: string, n = 0) => (n > 0 ? `${label}, ${n} alerte${n > 1 ? 's' : ''} de stock` : label);

/** Ember (or red when something is sold out) count bubble; pops when the count changes. */
function CountBubble({ count, out, style }: { count: number; out?: boolean; style?: object }) {
  const [scale] = useState(() => new Animated.Value(1));
  const prev = useRef(count);
  useEffect(() => {
    if (prev.current === count) return;
    prev.current = count;
    scale.setValue(0.6);
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [count, scale]);
  if (count <= 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.bubble, out && { backgroundColor: colors.danger }, style, { transform: [{ scale }] }]}>
      <Text style={styles.bubbleText}>{badgeText(count)}</Text>
    </Animated.View>
  );
}

type PressState = { pressed: boolean; hovered?: boolean };

/* ------------------------------------------------------------------ phone */

function TabButton({ icon, label, badge = 0, badgeOut, isFocused, onPress, ...rest }: TriggerChildProps) {
  const narrow = useWindowDimensions().width < NARROW_MAX;
  return (
    <Pressable
      {...rest}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityLabel={a11yLabel(label, badge)}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}>
      <View style={[styles.iconWrap, narrow && { width: 40 }, isFocused && styles.iconWrapActive]}>
        <Icon name={icon} size={22} color={isFocused ? colors.gold : colors.textMuted} active={isFocused} />
        <CountBubble count={badge} out={badgeOut} style={styles.bubbleTab} />
      </View>
      <Text style={[styles.label, isFocused && styles.labelActive, narrow && styles.labelNarrow]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Scan: same look as a tab, but opens the full-screen scanner (a pushed page, not a tab). */
function ScanButton() {
  const narrow = useWindowDimensions().width < NARROW_MAX;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scanner un cigare"
      onPress={() => {
        tap();
        router.push('/scan');
      }}
      style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}>
      <View style={[styles.iconWrap, narrow && { width: 40 }]}>
        <Icon name="scan" size={22} color={colors.textMuted} />
      </View>
      <Text style={[styles.label, narrow && styles.labelNarrow]} numberOfLines={1}>
        Scan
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

/** Hover tooltip for the icon-only sidebar (rendered outside the clipped panel). */
type Tip = { label: string; y: number } | null;
const TipCtx = createContext<{ collapsed: boolean; show: (label: string, target: unknown) => void; hide: () => void }>({
  collapsed: false,
  show: () => {},
  hide: () => {},
});

const web = Platform.OS === 'web';
/** Smooth width changes on web (RN-web passes CSS transitions through). */
const widthTransition = web ? ({ transitionProperty: 'width, margin-left', transitionDuration: '220ms', transitionTimingFunction: 'ease' } as object) : null;

function DesktopTabs({ badge }: { badge: { count: number; out: boolean } }) {
  const collapsed = useSidebarCollapsed();
  const width = useSidebarWidth();
  const updateSettings = useStore((s) => s.updateSettings);
  const [tip, setTip] = useState<Tip>(null);
  const ctx = {
    collapsed,
    show: (label: string, target: unknown) => {
      if (!collapsed || !web) return;
      const r = (target as HTMLElement | null)?.getBoundingClientRect?.();
      if (r) setTip({ label, y: r.top + r.height / 2 });
    },
    hide: () => setTip(null),
  };
  const toggle = () => {
    setTip(null);
    updateSettings({ sidebarCollapsed: !collapsed });
  };

  return (
    <TipCtx.Provider value={ctx}>
      <Tabs style={{ flex: 1, backgroundColor: colors.bg }} options={useWarmTabs()}>
        <TabSlot style={[{ flex: 1, marginLeft: width + SIDEBAR_MARGIN }, widthTransition]} />
        <TabList asChild>
          <View nativeID="pt-sidebar" style={StyleSheet.flatten([styles.sidebar, collapsed && styles.sidebarCollapsed, { width }, widthTransition])}>
            <Glass radius={30} />
            <View style={[styles.brandRow, collapsed && styles.brandRowCollapsed]}>
              <View style={styles.brandMark}>
                <LinearGradient colors={gradients.brass} style={StyleSheet.absoluteFill} />
                <View style={styles.layer}>
                  <Icon name="cigar" size={20} color={colors.onGold} fillOpacity={0.35} strokeWidth={1.9} />
                </View>
              </View>
              {!collapsed && <Text style={styles.brand}>Sea Cave</Text>}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={collapsed ? 'Agrandir le menu' : 'Réduire le menu'}
                onPress={toggle}
                onHoverIn={(e) => ctx.show('Agrandir le menu', e.currentTarget)}
                onHoverOut={ctx.hide}
                style={(st) => {
                  const { pressed, hovered } = st as PressState;
                  return [styles.collapseBtn, !collapsed && { marginLeft: 'auto' }, hovered && styles.collapseBtnHover, pressed && { opacity: 0.7 }];
                }}>
                <View style={{ transform: [{ rotate: collapsed ? '0deg' : '180deg' }] }}>
                  <Icon name="chevron" size={16} color={colors.textMuted} strokeWidth={2.2} />
                </View>
              </Pressable>
            </View>
            <SideWallet />
            {!collapsed && <Text style={styles.sideCaption}>Navigation</Text>}
            {TABS.map((t) => (
              <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
                <SideItem
                  icon={t.icon}
                  label={t.label}
                  collapsed={collapsed}
                  {...(t.name === 'cigares' ? { badge: badge.count, badgeOut: badge.out } : null)}
                />
              </TabTrigger>
            ))}
            {/* Footer actions scroll inside the panel on short windows (≥ 640 px) so nothing is cut. */}
            <ScrollView style={styles.sideScroll} contentContainerStyle={styles.sideScrollContent} showsVerticalScrollIndicator={false}>
              <SideActions />
            </ScrollView>
          </View>
        </TabList>
        {collapsed && tip && (
          <View pointerEvents="none" style={[styles.tip, { top: tip.y - 15, left: width + SIDEBAR_MARGIN + 8 }]}>
            <Text style={styles.tipText} numberOfLines={1}>{tip.label}</Text>
          </View>
        )}
      </Tabs>
    </TipCtx.Provider>
  );
}

function SideItem({ icon, label, badge = 0, badgeOut, collapsed, isFocused, onPress, ...rest }: TriggerChildProps & { collapsed?: boolean }) {
  const tip = useContext(TipCtx);
  return (
    <Pressable
      {...rest}
      onPress={(e) => onPress?.(e)}
      onHoverIn={(e) => tip.show(label, e.currentTarget)}
      onHoverOut={tip.hide}
      accessibilityRole="tab"
      accessibilityLabel={a11yLabel(label, badge)}
      accessibilityState={{ selected: !!isFocused }}
      style={(s) => {
        const { pressed, hovered } = s as PressState;
        return [
          styles.sideItem,
          collapsed && styles.sideItemCollapsed,
          hovered && !isFocused && styles.sideItemHover,
          isFocused && styles.sideItemActive,
          pressed && { opacity: 0.75 },
        ];
      }}>
      <Icon name={icon} size={22} color={isFocused ? colors.gold : colors.textMuted} active={isFocused} />
      {collapsed ? (
        <CountBubble count={badge} out={badgeOut} style={styles.bubbleCorner} />
      ) : (
        <>
          <Text style={[styles.sideLabel, isFocused && styles.sideLabelActive]}>{label}</Text>
          <CountBubble count={badge} out={badgeOut} style={styles.bubbleSide} />
          {isFocused && <View style={styles.sideDot} />}
        </>
      )}
    </Pressable>
  );
}

/** Portfolio summary under the brand: value, cigars, 30-day additions. Collapsed: wallet icon + tooltip. */
function SideWallet() {
  const { collapsed, show, hide } = useContext(TipCtx);
  const s = useWalletStats();
  const currency = useStore((st) => st.settings.currency);
  const [open, setOpen] = useState(false);
  if (s.empty) return null;
  const value = money(s.value, currency);
  const label = `Portefeuille : ${value}, ${s.count} cigare${s.count > 1 ? 's' : ''}`;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          hide();
          setOpen(true);
        }}
        onHoverIn={(e) => show(`Portefeuille · ${value}`, e.currentTarget)}
        onHoverOut={hide}
        style={(st) => {
          const { pressed, hovered } = st as PressState;
          return [collapsed ? styles.walletMini : styles.wallet, hovered && styles.walletHover, pressed && { opacity: 0.8 }];
        }}>
        {collapsed ? (
          <Icon name="wallet" size={21} color={colors.gold} fillOpacity={0.26} />
        ) : (
          <>
            <View style={styles.walletHead}>
              <View style={styles.walletCoin}>
                <Icon name="wallet" size={16} color={colors.gold} fillOpacity={0.3} />
              </View>
              <Text style={styles.walletCaption}>Portefeuille</Text>
              <Icon name="chevron" size={13} color={colors.textFaint} strokeWidth={2} />
            </View>
            <Text style={styles.walletValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <View style={styles.walletMetaRow}>
              <Icon name="cigar" size={15} color={colors.gold} fillOpacity={0.3} />
              <Text style={styles.walletMeta} numberOfLines={1}>
                {s.count} cigare{s.count > 1 ? 's' : ''} · {s.refs} réf.
              </Text>
            </View>
            <WalletDelta value={s.value} count={s.count} style={{ top: 12, right: 12 }} />
          </>
        )}
      </Pressable>
      <WalletSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function SideActions() {
  const { collapsed, show, hide } = useContext(TipCtx);
  const favCount = useStore((s) => s.lists.favorites.length);
  const { triggered } = useStockAlerts();
  const [phone, setPhone] = useState(false);
  const openFrame = () => {
    if (Platform.OS !== 'web') return;
    window.sessionStorage.setItem('vitola-frame', '1');
    window.location.reload();
  };
  return (
    <View style={[styles.sideFooter, collapsed && { alignItems: 'center' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scanner un cigare"
        onPress={() => router.push('/scan')}
        onHoverIn={(e) => show('Scanner un cigare', e.currentTarget)}
        onHoverOut={hide}
        style={({ pressed }) => [styles.sideCta, collapsed && styles.sideCtaCollapsed, pressed && { opacity: 0.85 }]}>
        <LinearGradient colors={gradients.brass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.layer, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <Icon name="scan" size={20} color={colors.onGold} fillOpacity={0.3} strokeWidth={2} />
          {!collapsed && <Text style={styles.sideCtaText}>Scanner un cigare</Text>}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajouter"
        onPress={() => router.push('/add')}
        onHoverIn={(e) => show('Ajouter…', e.currentTarget)}
        onHoverOut={hide}
        style={({ pressed }) => [styles.sideGhost, collapsed && styles.sideGhostCollapsed, pressed && { opacity: 0.8 }]}>
        <Icon name="add" size={20} color={colors.text} />
        {!collapsed && <Text style={styles.sideGhostText}>Ajouter…</Text>}
      </Pressable>
      <View style={[styles.sideSep, collapsed && { alignSelf: 'stretch' }]} />
      <SideLink icon="heart" label="Favoris" count={favCount} onPress={() => router.push('/favorites')} />
      <SideLink icon="bell" label="Alertes" count={triggered.length} hot onPress={() => router.push('/alerts')} />
      <SideLink icon="cutter" label="Outils" onPress={() => router.push('/tools')} />
      <SideLink icon="sliders" label="Réglages" onPress={() => router.push('/settings')} />
      <SideLink icon="qr" label="Sur mon téléphone" onPress={() => setPhone(true)} />
      <SideLink icon="phone" label="Aperçu iPhone" onPress={openFrame} />
      <PhoneConnectSheet visible={phone} onClose={() => setPhone(false)} />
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
  const { collapsed, show, hide } = useContext(TipCtx);
  const lit = hot && count > 0;
  const text = count > 99 ? '99+' : String(count);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
      onPress={onPress}
      onHoverIn={(e) => show(label, e.currentTarget)}
      onHoverOut={hide}
      style={(s) => {
        const { pressed, hovered } = s as PressState;
        return [styles.sideLink, collapsed && styles.sideLinkCollapsed, hovered && styles.sideItemHover, pressed && { opacity: 0.7 }];
      }}>
      <Icon name={icon} size={19} color={lit ? colors.ember : colors.textMuted} fillOpacity={lit ? 0.3 : 0} />
      {!collapsed && <Text style={[styles.sideLinkText, { flex: 1 }]} numberOfLines={1}>{label}</Text>}
      {count > 0 &&
        (collapsed ? (
          <View style={[styles.bubble, styles.bubbleCorner, !lit && styles.bubbleQuiet]}>
            <Text style={[styles.bubbleText, !lit && { color: colors.text }]}>{badgeText(count)}</Text>
          </View>
        ) : (
          <View style={[styles.sideCount, lit && { backgroundColor: colors.ember }]}>
            <Text style={[styles.sideCountText, lit && { color: '#fff' }]}>{text}</Text>
          </View>
        ))}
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

  // stock-alert count bubble
  bubble: {
    // border-box: 2px ring + ≥16px fill (≥ 18×18 visible bubble).
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 12, color: '#fff', textAlign: 'center' },
  bubbleTab: { position: 'absolute', top: -6, right: 2, zIndex: 2 },
  bubbleSide: { position: 'relative' },
  bubbleCorner: { position: 'absolute', top: 1, right: 0, zIndex: 2 },
  bubbleQuiet: { backgroundColor: colors.surfaceHigh },

  // desktop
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
    paddingTop: 18,
    paddingBottom: 14,
    gap: 2,
    overflow: 'hidden',
    ...shadow,
  },
  sidebarCollapsed: { paddingHorizontal: 14 },
  sideScroll: { flex: 1, minHeight: 0, marginTop: 6 },
  // marginTop auto on the footer pins it to the bottom when there is room.
  sideScrollContent: { flexGrow: 1 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, marginBottom: 18 },
  brandRowCollapsed: { flexDirection: 'column', paddingHorizontal: 0, gap: 10, marginBottom: 12 },
  collapseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.14)',
    backgroundColor: 'rgba(255,240,220,0.05)',
  },
  collapseBtnHover: { backgroundColor: 'rgba(255,240,220,0.1)' },
  tip: {
    position: 'absolute',
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    zIndex: 50,
    boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
  } as object,
  tipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12, borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.6, color: colors.text },
  wallet: {
    marginHorizontal: 2,
    marginBottom: 16,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 12,
    gap: 2,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.26)',
    backgroundColor: 'rgba(230,186,108,0.07)',
  },
  walletMini: {
    width: 48,
    height: 48,
    alignSelf: 'center',
    marginBottom: 12,
    borderRadius: 24,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.3)',
    backgroundColor: 'rgba(230,186,108,0.08)',
  },
  walletHover: { backgroundColor: 'rgba(230,186,108,0.12)' },
  walletHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  walletCoin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(230,186,108,0.16)',
  },
  walletCaption: { flex: 1, fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.textMuted },
  walletValue: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.5, color: colors.text, fontVariant: ['tabular-nums'] },
  walletMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  walletMeta: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  sideCaption: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.textFaint,
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: radius.md, borderCurve: 'continuous',
  },
  sideItemCollapsed: { width: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 0, gap: 0 },
  sideItemHover: { backgroundColor: 'rgba(255,240,220,0.05)' },
  sideItemActive: { backgroundColor: 'rgba(230,186,108,0.13)' },
  sideLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted, flex: 1 },
  sideLabelActive: { color: colors.text, fontFamily: fonts.bold },
  sideDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  sideFooter: { marginTop: 'auto', gap: 4 },
  sideCta: {
    height: 46,
    borderRadius: radius.md, borderCurve: 'continuous',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sideCtaCollapsed: { width: 48, height: 48, borderRadius: 24 },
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
  sideGhostCollapsed: { width: 44, height: 44, borderRadius: 22 },
  sideGhostText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  sideSep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,240,220,0.1)', marginVertical: 6 },
  sideLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.sm, borderCurve: 'continuous',
  },
  sideLinkCollapsed: { width: 44, height: 40, justifyContent: 'center', paddingHorizontal: 0, gap: 0 },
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

/**
 * Tabs are lazy (fast first paint), then all of them are mounted, hidden, once the app is idle.
 * The first tap on Cigares / Journal then finds its page ready: the slide starts at once and
 * carries the real page, instead of waiting ~350 ms for it to build.
 */
function useWarmTabs() {
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    if (warm) return;
    const w = globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => {
      setWarm(true);
      // The tab router only renders routes that are in its state: an unvisited tab is not there,
      // so `lazy: false` alone mounts nothing. PRELOAD adds it (same route key the tap will
      // focus → the real page is already built, hidden, and the slide starts at once).
      const here = typeof window !== 'undefined' ? window.location.pathname : '';
      if (TABS.some((t) => t.href === here))
        for (const t of TABS) if (t.href !== here) try { router.prefetch(t.href); } catch { /* not ready: lazy mount */ }
      // Their pictures are `loading="lazy"`: hidden, they never load, then cross-fade in after
      // the slide. Fetch them now (web).
      setTimeout(() => {
        if (typeof document === 'undefined') return;
        let n = 0;
        for (const img of Array.from(document.images))
          if (!img.complete && img.loading === 'lazy' && !img.getClientRects().length && n++ < 40) img.loading = 'eager';
      }, 800);
    };
    const t = setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 2000 }) : go()), 1500);
    return () => clearTimeout(t);
  }, [warm]);
  // `lazy` is read by TabSlot's default renderer but missing from ExpoTabsScreenOptions' type.
  return useMemo(() => ({ screenOptions: { lazy: !warm } as ComponentProps<typeof Tabs>['options'] extends infer O ? NonNullable<O> extends { screenOptions?: infer S } ? Extract<S, object> : never : never }), [warm]);
}
