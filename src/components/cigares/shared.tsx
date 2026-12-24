import { Ionicons } from '@expo/vector-icons';
import { ScanShortcut } from '@/components/scan/scan-shortcut';
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { create } from 'zustand';

import { CigarList, buildRows, matchRow, sortRows, useGridWidth } from '@/components/cellar/cigar-list';
import { Icon, type IconGlyph } from '@/components/icons';
import { Glass, PageTitle, tap } from '@/components/ui';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';

/**
 * « Cigares » = Ma cave + Explorer (catalogue) on ONE tab. Both segments share the header,
 * the search bar and the search text, so switching never loses what was typed.
 */
export type CigaresView = 'cave' | 'explore';

export const isCigaresView = (v: unknown): v is CigaresView => v === 'cave' || v === 'explore';

/** Shared search text of the two segments (`null` = not set yet: the URL decides). */
export const useCigaresQuery = create<{ q: string | null }>(() => ({ q: null }));
export const setCigaresQuery = (q: string) => {
  if (useCigaresQuery.getState().q !== q) useCigaresQuery.setState({ q });
};

/** Big title + glass segmented control « Ma cave · Explorer ». */
export function CigaresHead({ view, onView }: { view: CigaresView; onView: (v: CigaresView) => void }) {
  return (
    <View style={styles.head}>
      <PageTitle title="Cigares" />
      <ViewSwitch value={view} onChange={onView} />
    </View>
  );
}

const VIEWS: { key: CigaresView; label: string; icon: IconGlyph }[] = [
  { key: 'cave', label: 'Ma cave', icon: 'humidor' },
  { key: 'explore', label: 'Explorer', icon: 'compass' },
];

/** iOS-style glass segmented control: a lighter pill marks the active side. */
function ViewSwitch({ value, onChange }: { value: CigaresView; onChange: (v: CigaresView) => void }) {
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      <Glass radius={radius.pill} cheap />
      {VIEWS.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            aria-selected={on}
            onPress={() => {
              if (on) return;
              tap();
              onChange(o.key);
            }}
            style={({ pressed }) => [styles.seg, on && styles.segOn, pressed && !on && { opacity: 0.7 }]}>
            <Icon name={o.icon} size={17} color={on ? colors.gold : colors.textMuted} active={on} />
            <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Glass pill search field (same look in both segments). */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (q: string) => void; placeholder: string }) {
  return (
    <View style={styles.search}>
      <Glass radius={radius.pill} cheap />
      <View style={styles.searchInner}>
        <View style={styles.layer}>
          <Icon name="search" size={19} color={colors.textMuted} />
        </View>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.gold}
          style={styles.searchInput}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Rechercher un cigare"
        />
        {value.length > 0 && (
          <Pressable hitSlop={10} onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Effacer la recherche">
            <Ionicons name="close-circle" size={18} color={colors.textFaint} />
          </Pressable>
        )}
        <ScanShortcut />
      </View>
    </View>
  );
}

/** Square glass-ish tool button next to the search (filters / sort / alerts). */
export function ToolButton({
  icon,
  label,
  on,
  count = 0,
  hot,
  onPress,
}: {
  icon: IconGlyph;
  label: string;
  on?: boolean;
  /** Bubble in the corner (0 = hidden). */
  count?: number;
  /** Ember icon (alerts). */
  hot?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!on }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tool, on && styles.toolOn, pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] }]}>
      <Icon name={icon} size={21} color={on ? colors.onGold : hot ? colors.ember : colors.text} active={on || hot} />
      {count > 0 && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{count > 9 ? '9+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Quiet group caption for mixed search results (« Dans ma cave », « Catalogue »). */
export function GroupHead({ title, count, action, onAction }: { title: string; count?: number; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle} numberOfLines={1}>
        {title}
        {count != null ? <Text style={styles.groupCount}>{`  ${count}`}</Text> : null}
      </Text>
      {action && onAction && (
        <Pressable hitSlop={10} accessibilityRole="button" onPress={onAction} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Text style={styles.groupAction} numberOfLines={1}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Rows of the « Dans ma cave » group shown above catalogue results. */
const CAVE_PREVIEW_ROWS = 2;

/** « Dans ma cave » matches for a search typed in Explorer (nothing when none match). */
export function CaveMatches({ q, onAll, footer }: { q: string; onAll: () => void; footer?: ReactNode }) {
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);
  const { cols } = useGridWidth();
  const rows = useMemo(() => {
    const t = q.trim();
    if (!t) return [];
    return sortRows(buildRows(items, logs).filter((r) => matchRow(r, t)), 'date', false);
  }, [items, logs, q]);
  if (rows.length === 0) return null;
  const limit = cols * CAVE_PREVIEW_ROWS;
  return (
    <View>
      <GroupHead title="Dans ma cave" count={rows.length} action={rows.length > limit ? 'Tout voir' : undefined} onAction={onAll} />
      <CigarList rows={rows} sort="brand" limit={limit} />
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { marginBottom: spacing.md },
  switch: {
    flexDirection: 'row',
    height: 44,
    padding: 4,
    gap: 4,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    marginTop: -spacing.sm,
    // Desktop: a compact control, not a full-width bar.
    width: '100%',
    maxWidth: 460,
  },
  seg: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    zIndex: 1,
  },
  segOn: {
    backgroundColor: 'rgba(255,240,220,0.13)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.16)',
  },
  segText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted, flexShrink: 1 },
  segTextOn: { fontFamily: fonts.bold, color: colors.text },
  layer: { position: 'relative', zIndex: 1, flexShrink: 0 },
  search: { flex: 1, minWidth: 0, height: 46, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  searchInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  searchInput: { flex: 1, minWidth: 0, height: '100%', fontFamily: fonts.body, fontSize: 16, color: colors.text, outlineStyle: 'none' } as object,
  tool: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  toolOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  bubble: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  bubbleText: { fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 13, color: '#fff' },
  group: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.xl, marginBottom: -spacing.xs },
  groupTitle: { flex: 1, minWidth: 0, fontFamily: fonts.display, fontSize: 20, lineHeight: 25, letterSpacing: -0.4, color: colors.text },
  groupCount: { fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0, color: colors.textFaint },
  groupAction: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
});
