import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { tap } from '@/components/ui';
import { Glass } from '@/components/ui/glass';
import { alertState } from '@/lib/alerts';
import { useAppBadge } from '@/lib/app-badge';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius } from '@/theme';
import type { CollectionItem } from '@/types';

type Toast = { key: number; state: 'low' | 'out'; name: string; stock: number; more: number };

const HIDE_MS = 4000;
const native = Platform.OS !== 'web';

/**
 * Global in-app toast for stock alerts (+ system badge via useAppBadge).
 * Fires only when a stock change, after mount, makes a cigar cross into 'low' or 'out'.
 * Matching is per item id, so hydration, demo load or reset (all new ids) never fire.
 */
export function StockToast() {
  // Root-mounted, so the PWA badge / "(n) " title prefix also holds on stack screens (item, alerts…).
  useAppBadge();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const [anim] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(
    () =>
      useStore.subscribe((s, prev) => {
        if (s.items === prev.items || !s.hydrated || !prev.hydrated) return;
        const before = new Map<string, CollectionItem>(prev.items.map((i) => [i.id, i]));
        const crossed: { item: CollectionItem; state: 'low' | 'out' }[] = [];
        for (const item of s.items) {
          const old = before.get(item.id);
          if (!old || old === item) continue;
          if (stockOf(item) >= stockOf(old)) continue; // only stock going down
          const was = alertState(old);
          const now = alertState(item);
          if ((now === 'low' || now === 'out') && now !== was) crossed.push({ item, state: now });
        }
        if (!crossed.length) return;
        crossed.sort((a, b) => Number(b.state === 'out') - Number(a.state === 'out'));
        const { item, state } = crossed[0];
        setToast({ key: ++seq.current, state, name: `${item.brand} ${item.line}`, stock: stockOf(item), more: crossed.length - 1 });
      }),
    [],
  );

  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: native }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  };

  useEffect(() => {
    if (!toast) return;
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, friction: 8, tension: 90, useNativeDriver: native }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(hide, HIDE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.key]);

  if (!toast) return null;
  const out = toast.state === 'out';
  const tint = out ? colors.danger : colors.ember;
  const title = out ? 'Épuisé' : 'Stock bas';
  const detail = out ? 'plus aucun en cave' : `${toast.stock} restant${toast.stock > 1 ? 's' : ''}`;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { top: Math.max(insets.top, 10) + 6 },
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] },
      ]}>
      <Pressable
        accessibilityRole="alert"
        accessibilityLabel={`${title} : ${toast.name} — ${detail}. Toucher pour fermer.`}
        onPress={hide}
        style={[styles.card, { borderColor: out ? 'rgba(229,88,91,0.55)' : 'rgba(233,120,74,0.5)' }]}>
        <Glass radius={22} strong />
        <View style={[styles.icon, { backgroundColor: out ? colors.dangerSoft : colors.emberSoft }]}>
          <Icon name="bell" size={18} color={tint} active />
        </View>
        <View style={styles.body}>
          <Text style={styles.line} numberOfLines={2}>
            <Text style={[styles.title, { color: tint }]}>{title} : </Text>
            {toast.name}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {detail}
            {toast.more > 0 ? ` · +${toast.more} autre${toast.more > 1 ? 's' : ''}` : ''}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voir les alertes"
          hitSlop={8}
          onPress={() => {
            tap();
            hide();
            router.push('/alerts');
          }}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
          <Text style={styles.actionText}>Voir</Text>
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 1000, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    // Glass alone is too see-through over busy headers: add a dense espresso tint.
    backgroundColor: 'rgba(22,17,13,0.82)',
    boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
  },
  icon: { position: 'relative', zIndex: 1, width: 36, height: 36, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  body: { position: 'relative', zIndex: 1, flex: 1, minWidth: 0 },
  line: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, color: colors.text },
  title: { fontFamily: fonts.bold },
  sub: { fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 17, color: colors.textMuted, marginTop: 1 },
  action: {
    position: 'relative',
    zIndex: 1,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.onGold },
});
