import { Ionicons } from '@expo/vector-icons';
import { Stagger } from '@/components/ui/stagger';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, CigarThumb, Glass, T, tap } from '@/components/ui';
import { useIsDesktop } from '@/lib/layout';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem, Humidor } from '@/types';

const SHEET_RADIUS = 30;
const native = Platform.OS !== 'web';

/**
 * Bulk move: tick cigars of one humidor, pick a destination, one "Déplacer".
 * `onMoved` gets the previous humidor of each moved item (for a 5 s undo).
 */
export function MoveSheet({
  from,
  items,
  onClose,
  onMoved,
}: {
  from: Humidor;
  items: CollectionItem[];
  onClose: () => void;
  onMoved: (ids: string[], dest: Humidor | undefined) => void;
}) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const { height } = useWindowDimensions();
  const humidors = useStore((s) => s.humidors);
  const updateItem = useStore((s) => s.updateItem);
  const others = useMemo(() => humidors.filter((h) => h.id !== from.id), [humidors, from.id]);

  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  // undefined = not chosen yet; null = "Sans humidor".
  const [dest, setDest] = useState<string | null | undefined>(others.length === 1 ? others[0].id : undefined);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(progress, { toValue: 1, friction: 9, tension: 70, useNativeDriver: native }).start();
  }, [progress]);

  const close = () =>
    Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: native }).start(() => onClose());

  const all = selected.size === items.length && items.length > 0;
  const toggle = (id: string) => {
    tap();
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const count = items.filter((i) => selected.has(i.id)).reduce((n, i) => n + stockOf(i), 0);
  const destHumidor = dest ? others.find((h) => h.id === dest) : undefined;
  const ready = selected.size > 0 && dest !== undefined;

  const move = () => {
    const ids = [...selected];
    for (const id of ids) updateItem(id, { humidorId: dest ?? undefined });
    onMoved(ids, destHumidor);
    close();
  };

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [desktop ? 24 : height, 0] });

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Fermer" />
      </Animated.View>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, desktop ? styles.hostDesktop : styles.hostPhone]}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            desktop ? styles.sheetDesktop : styles.sheetPhone,
            { maxHeight: height * (desktop ? 0.8 : 0.88), transform: [{ translateY }] },
            desktop && { opacity: progress },
          ]}>
          <Glass radius={SHEET_RADIUS} strong rim />
          <View style={styles.head}>
            {!desktop && <View style={styles.grabber} />}
            <View style={styles.titleRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title} numberOfLines={1}>Déplacer des cigares</Text>
                <T variant="small" numberOfLines={1}>Depuis « {from.name} »</T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={8} onPress={close} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <Stagger offset={1}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: all }}
              onPress={() => {
                tap();
                setSelected(all ? new Set() : new Set(items.map((i) => i.id)));
              }}
              style={styles.allRow}>
              <Check on={all} />
              <Text style={styles.allText}>{all ? 'Tout désélectionner' : `Tout sélectionner (${items.length})`}</Text>
            </Pressable>
            {items.map((item) => {
              const on = selected.has(item.id);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${item.brand} ${item.line}`}
                  onPress={() => toggle(item.id)}
                  style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && { opacity: 0.8 }]}>
                  <Check on={on} />
                  <CigarThumb shade={item.wrapperShade} photoUri={item.photoUri} height={40} style={styles.thumb} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.name} numberOfLines={1}>{item.brand}</Text>
                    <T variant="small" numberOfLines={1}>{item.line} · {stockOf(item)} en stock</T>
                  </View>
                </Pressable>
              );
            })}

            <T variant="caption" style={{ marginTop: spacing.lg }}>Déplacer vers</T>
            {others.length === 0 ? (
              <View style={{ gap: spacing.sm }}>
                <T variant="small">Vous n’avez pas d’autre humidor.</T>
                <Button
                  label="Créer un humidor"
                  icon="add"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    onClose();
                    router.push('/humidor/new');
                  }}
                />
              </View>
            ) : (
              <View style={styles.chips}>
                {others.map((h) => (
                  <Chip key={h.id} icon="cube-outline" label={h.name} selected={dest === h.id} onPress={() => setDest(h.id)} />
                ))}
                <Chip label="Sans humidor" selected={dest === null} onPress={() => setDest(null)} />
              </View>
            )}
            </Stagger>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: (desktop ? 0 : insets.bottom) + spacing.lg }]}>
            <Button
              label={
                selected.size === 0
                  ? 'Sélectionnez des cigares'
                  : dest === undefined
                    ? 'Choisissez une destination'
                    : `Déplacer ${count} cigare${count > 1 ? 's' : ''}`
              }
              icon="swap-horizontal"
              size="lg"
              disabled={!ready}
              onPress={move}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <View style={[styles.check, on && styles.checkOn]}>
      {on && <Ionicons name="checkmark" size={15} color={colors.onGold} />}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(15,11,8,0.74)', ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(10px) saturate(120%)' } as object) : null) },
  hostPhone: { justifyContent: 'flex-end', alignItems: 'center' },
  hostDesktop: { justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
  sheet: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'rgba(22,17,13,0.92)',
    borderCurve: 'continuous',
    boxShadow: '0 -18px 48px rgba(0,0,0,0.5)',
  },
  sheetPhone: { maxWidth: 640, borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS },
  sheetDesktop: { maxWidth: 520, borderRadius: SHEET_RADIUS, boxShadow: '0 30px 80px rgba(0,0,0,0.6)' },
  head: { paddingHorizontal: spacing.xl, paddingTop: 8, paddingBottom: spacing.md },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 5,
    borderRadius: 3,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.28)',
    marginBottom: spacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.text },
  closeBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(246,236,223,0.1)' },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.sm },
  allRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  allText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.gold },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.04)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowOn: { borderColor: 'rgba(230,186,108,0.45)', backgroundColor: 'rgba(230,186,108,0.08)' },
  thumb: { width: 52, borderRadius: radius.sm },
  name: { fontFamily: fonts.displaySemi, fontSize: 15.5, color: colors.text },
  check: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md },
});
