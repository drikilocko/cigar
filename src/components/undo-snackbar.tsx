import { useCallback, useContext, useEffect, useState } from 'react';
import { WalletDockContext } from '@/components/wallet-pill';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconGlyph } from '@/components/icons';
import { tap } from '@/components/ui';
import { Glass } from '@/components/ui/glass';
import { useIsDesktop } from '@/lib/layout';
import { colors, fonts, radius } from '@/theme';

export type SnackAction = { label: string; icon?: IconGlyph; onPress: () => void };
export type Snack = { text: string; action?: SnackAction; secondary?: SnackAction };

const SHOW_MS = 5000;
const native = Platform.OS !== 'web';

/**
 * Screen-local snackbar ("Relevé supprimé  [Annuler]") replacing confirmations for harmless
 * actions: act immediately, undo for 5 s. Render `node` as the last child of the screen root.
 *
 *   const snack = useSnackbar();
 *   snack.show({ text: 'Relevé supprimé', action: { label: 'Annuler', icon: 'undo', onPress: restore } });
 */
export function useSnackbar({ tabs = false }: { tabs?: boolean } = {}) {
  const [snack, setSnack] = useState<(Snack & { key: number }) | null>(null);
  const show = useCallback((s: Snack) => setSnack({ ...s, key: Date.now() }), []);
  const hide = useCallback(() => setSnack(null), []);
  const node = <Snackbar snack={snack} onHide={hide} tabs={tabs} />;
  return { show, hide, node };
}

function Snackbar({ snack, onHide, tabs }: { snack: (Snack & { key: number }) | null; onHide: () => void; tabs: boolean }) {
  const docked = useContext(WalletDockContext); // tab screens: stay above the wallet dock
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const [anim] = useState(() => new Animated.Value(0));
  const [bar] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!snack) return;
    anim.setValue(0);
    bar.setValue(1);
    Animated.spring(anim, { toValue: 1, friction: 8, tension: 90, useNativeDriver: native }).start();
    Animated.timing(bar, { toValue: 0, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: false }).start();
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: native }).start(() => onHide());
    }, SHOW_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snack?.key]);

  if (!snack) return null;
  const button = (a: SnackAction, primary: boolean) => (
    <Pressable
      key={a.label}
      accessibilityRole="button"
      accessibilityLabel={a.label}
      hitSlop={8}
      onPress={() => {
        tap();
        onHide();
        a.onPress();
      }}
      style={({ pressed }) => [styles.btn, primary && styles.btnPrimary, pressed && { opacity: 0.7 }]}>
      {a.icon && <Icon name={a.icon} size={15} color={primary ? colors.onGold : colors.gold} strokeWidth={2} />}
      <Text style={[styles.btnText, primary && { color: colors.onGold }]} numberOfLines={1}>{a.label}</Text>
    </Pressable>
  );

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { bottom: insets.bottom + (tabs && !desktop ? (docked ? 184 : 100) : 24) },
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] },
      ]}>
      <View style={styles.card} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Glass radius={20} strong />
        <View style={styles.icon}>
          <Icon name="check" size={16} color={colors.onGold} strokeWidth={2.2} />
        </View>
        <Text style={styles.text} numberOfLines={2}>{snack.text}</Text>
        {snack.secondary && button(snack.secondary, false)}
        {snack.action && button(snack.action, !!snack.secondary)}
        <Animated.View style={[styles.bar, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1001, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: 'rgba(22,17,13,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.35)',
    boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
  },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold },
  text: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 18, color: colors.text },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(230,186,108,0.14)',
    flexShrink: 0,
  },
  btnPrimary: { backgroundColor: colors.gold },
  btnText: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: colors.gold, opacity: 0.6 },
});
