import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';

import { Glass, tap } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

/** At most 3 columns: still readable side by side on a phone. */
export const COMPARE_MAX = 3;

interface CompareState {
  /** Selection mode: card taps pick cigars instead of opening them. */
  on: boolean;
  ids: string[];
  start: (id?: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  stop: () => void;
}

/** Session-only compare selection (shared by Découvrir and its pushed results). */
export const useCompare = create<CompareState>()((set) => ({
  on: false,
  ids: [],
  start: (id) => set((s) => ({ on: true, ids: id && !s.ids.includes(id) ? [...s.ids, id].slice(-COMPARE_MAX) : s.ids })),
  toggle: (id) =>
    set((s) => ({
      ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : s.ids.length < COMPARE_MAX ? [...s.ids, id] : s.ids,
    })),
  remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
  stop: () => set({ on: false, ids: [] }),
}));

/**
 * Only screens that render a <CompareBar> enable selection, so a card elsewhere (cigar
 * page rail, home…) never turns into a checkbox without a way to finish the comparison.
 */
const ScopeCtx = createContext(false);
export const CompareScope = ({ children }: { children: ReactNode }) => <ScopeCtx.Provider value>{children}</ScopeCtx.Provider>;

/** Compare props for one card / row: null when outside a compare scope. */
export function useComparePick(id: string) {
  const scoped = useContext(ScopeCtx);
  const on = useCompare((s) => scoped && s.on);
  const picked = useCompare((s) => scoped && s.ids.includes(id));
  const full = useCompare((s) => s.ids.length >= COMPARE_MAX);
  if (!scoped) return null;
  return {
    on,
    picked,
    disabled: on && !picked && full,
    toggle: () => {
      tap();
      useCompare.getState().toggle(id);
    },
    start: () => {
      tap();
      useCompare.getState().start(id);
    },
  };
}

export const openCompare = (ids: string[]) => router.push({ pathname: '/compare', params: { ids: ids.join(',') } });

/** Round check shown on cards / rows while selecting. */
export function CompareCheck({ picked, disabled, name, onPress }: { picked: boolean; disabled?: boolean; name: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked, disabled }}
      accessibilityLabel={`${picked ? 'Désélectionner' : 'Sélectionner'} ${name} pour comparer`}
      hitSlop={8}
      disabled={disabled}
      onPress={(e) => {
        e?.stopPropagation?.();
        onPress();
      }}
      style={({ pressed }) => [styles.check, picked && styles.checkOn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.8 }]}>
      {picked && <Ionicons name="checkmark" size={18} color={colors.onGold} />}
    </Pressable>
  );
}

/** Floating glass bar while selecting: count, cancel, "Comparer (n)". */
export function CompareBar({ bottom }: { bottom: number }) {
  const on = useCompare((s) => s.on);
  const ids = useCompare((s) => s.ids);
  const stop = useCompare((s) => s.stop);
  if (!on) return null;
  const ready = ids.length >= 2;
  return (
    <View pointerEvents="box-none" style={[styles.barWrap, { bottom }]}>
      <View style={styles.bar}>
        <Glass radius={radius.pill} strong />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Annuler la comparaison"
          hitSlop={6}
          onPress={() => {
            tap();
            stop();
          }}
          style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.7 }]}>
          <Ionicons name="close" size={20} color={colors.text} />
        </Pressable>
        <Text style={styles.hint} numberOfLines={1}>
          {ids.length === 0 ? 'Choisissez 2 ou 3' : ready ? `${ids.length} sur ${COMPARE_MAX}` : 'Encore 1'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Comparer (${ids.length})`}
          accessibilityState={{ disabled: !ready }}
          disabled={!ready}
          onPress={() => {
            tap();
            openCompare(ids);
          }}
          style={({ pressed }) => [styles.go, !ready && styles.goOff, pressed && { opacity: 0.85 }]}>
          <Ionicons name="git-compare-outline" size={17} color={ready ? colors.onGold : colors.textMuted} />
          <Text style={[styles.goText, !ready && { color: colors.textMuted }]}>Comparer ({ids.length})</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  check: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14,12,10,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  checkOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  barWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.lg, zIndex: 20 },
  bar: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: 6,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  cancel: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  hint: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  go: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
    flexShrink: 0,
  },
  goOff: { backgroundColor: colors.surfaceHigh },
  goText: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.onGold },
});
