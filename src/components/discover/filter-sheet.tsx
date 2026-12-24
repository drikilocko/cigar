import { useMemo } from 'react';
import { Stagger } from '@/components/ui/stagger';
import { MotionModal } from '@/components/ui/motion-modal';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconGlyph } from '@/components/icons';
import { Button, Glass, tap } from '@/components/ui';
import { FILTERS, SORTS, facetCounts, type FilterKey, type Filters, type SortKey } from '@/data/browse';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';

/**
 * Bottom sheet with every filter + sort. Changes apply live (the result count in the
 * footer updates as you tap); "Voir N résultats" just closes the sheet.
 */
export function FilterSheet({
  visible,
  onClose,
  query,
  filters,
  setFilter,
  sort,
  setSort,
  only,
  favOnly,
  setFavOnly,
  favCount,
  resultCount,
  onReset,
}: {
  visible: boolean;
  onClose: () => void;
  query: string;
  filters: Filters;
  setFilter: (k: FilterKey, v: string | undefined) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
  only: Set<string> | null;
  favOnly: boolean;
  setFavOnly: (v: boolean) => void;
  favCount: number;
  resultCount: number;
  onReset: () => void;
}) {
  const insets = useSafeAreaInsets();
  const counts = useMemo(() => {
    if (!visible) return null;
    const m = new Map<FilterKey, Map<string, number>>();
    FILTERS.forEach((f) => m.set(f.key, facetCounts(f.key, query, filters, only)));
    return m;
  }, [visible, query, filters, only]);

  return (
    <MotionModal visible={visible} onClose={onClose} backdropLabel="Fermer les filtres">
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
        <Glass strong radius={28} cheap />
        <View style={styles.grabber} />
        <View style={styles.head}>
          <Text style={styles.title}>Filtres</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer" style={styles.close}>
            <Text style={styles.closeX}>×</Text>
          </Pressable>
        </View>

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.lg }} showsVerticalScrollIndicator={false}>
          <Stagger offset={1}>
          <Section title="Trier par">
            {SORTS.map((s) => (
              <Opt key={s.key} label={s.label} on={sort === s.key} onPress={() => setSort(s.key)} />
            ))}
          </Section>

          {favCount > 0 && (
            <Section title="Mes listes">
              <Opt label={`Favoris · ${favCount}`} icon="heart" on={favOnly} onPress={() => setFavOnly(!favOnly)} />
            </Section>
          )}

          {FILTERS.map((f) => {
            const c = counts?.get(f.key);
            const cur = filters[f.key];
            const toggle = (v: string) => setFilter(f.key, cur === v ? undefined : v);
            return (
              <Section key={f.key} title={f.label === 'Cape' ? 'Couleur de cape' : f.label}>
                {f.options.map((o) => {
                  const n = c?.get(o.value) ?? 0;
                  const on = cur === o.value;
                  if (f.key === 'shade')
                    return (
                      <Pressable
                        key={o.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: !n && !on }}
                        disabled={!n && !on}
                        onPress={() => {
                          tap();
                          toggle(o.value);
                        }}
                        style={[styles.swatchOpt, !n && !on && { opacity: 0.35 }]}>
                        <View style={[styles.swatch, { backgroundColor: wrapperColors[o.value] }, on && styles.swatchOn]} />
                        <Text style={[styles.swatchLabel, on && { color: colors.gold }]}>{o.label}</Text>
                      </Pressable>
                    );
                  return <Opt key={o.value} label={o.label} count={n} on={on} disabled={!n && !on} onPress={() => toggle(o.value)} />;
                })}
              </Section>
            );
          })}
          </Stagger>
        </ScrollView>

        <View style={styles.footer}>
          <Button label="Réinitialiser" variant="secondary" style={{ flex: 1, paddingHorizontal: 8 }} onPress={onReset} />
          <Button
            label={resultCount ? `Voir ${resultCount} résultat${resultCount > 1 ? 's' : ''}` : 'Aucun résultat'}
            style={{ flex: 1.5, paddingHorizontal: 8 }}
            onPress={onClose}
          />
        </View>
      </View>
    </MotionModal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

function Opt({
  label,
  count,
  on,
  disabled,
  icon,
  onPress,
}: {
  label: string;
  count?: number;
  on: boolean;
  disabled?: boolean;
  icon?: IconGlyph;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.opt, on && styles.optOn, disabled && { opacity: 0.35 }, pressed && { opacity: 0.8 }]}>
      {icon && <Icon name={icon} size={15} color={on ? colors.onGold : colors.gold} active={on} />}
      <Text style={[styles.optText, on && { color: colors.onGold }]}>{label}</Text>
      {count != null && <Text style={[styles.optCount, on && { color: colors.onGold }]}>{count}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 22, color: colors.text },
  close: { width: 34, height: 34, borderRadius: 17, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  closeX: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 22, color: colors.text },
  section: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.textMuted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    flexShrink: 0,
  },
  optOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  optText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text },
  optCount: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.textFaint },
  swatchOpt: { alignItems: 'center', gap: 4, width: 72 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderCurve: 'continuous', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  swatchOn: { borderWidth: 3, borderColor: colors.gold },
  swatchLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.textMuted, textAlign: 'center' },
  footer: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
});
