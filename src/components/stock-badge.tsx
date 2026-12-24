import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icons';
import { ALERT_META, alertState } from '@/lib/alerts';
import { stockOf } from '@/store';
import { colors, fonts, radius } from '@/theme';
import type { CollectionItem } from '@/types';

/**
 * Stock count + alert, pinned to the TOP-RIGHT corner of a cigar card/row/thumbnail.
 * Parent must be `position: relative` (default in RN) and not clip it if `overlap`.
 *
 *  ● plain count      — no alert configured
 *  ● count + bell     — alert set, stock fine
 *  ● ember "2 ▲ bas"  — stock ≤ threshold
 *  ● red "Épuisé"     — 0 left
 */
export function StockBadge({
  item,
  corner = true,
  compact,
  alertOnly,
  style,
}: {
  item: CollectionItem;
  /** true: absolutely positioned at the top-right corner. false: inline. */
  corner?: boolean;
  /** Count only (no label), for small thumbnails. */
  compact?: boolean;
  /** The count is already shown nearby (card stepper): render only a triggered alert. */
  alertOnly?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const n = stockOf(item);
  const state = alertState(item);
  const m = ALERT_META[state];
  const triggered = state === 'low' || state === 'out';
  const label = state === 'out' ? 'Épuisé' : compact || !triggered ? null : 'Stock bas';
  if (alertOnly && !triggered) return null;
  // Count already visible: a low-stock alert is just the ember bell, sold out is the "Épuisé" pill.
  const bare = !!alertOnly;

  return (
    <View
      accessibilityLabel={`Stock : ${n}${triggered ? `, ${m.label}` : ''}`}
      style={[styles.badge, corner && styles.corner, { backgroundColor: m.bg }, triggered && styles.hot, style]}>
      {state !== 'none' && (
        <Icon name={state === 'muted' ? 'bellOff' : 'bell'} size={12} color={triggered ? m.fg : state === 'ok' ? colors.success : colors.textMuted} strokeWidth={2} fillOpacity={triggered ? 0.35 : 0.2} />
      )}
      {(state === 'out' && !compact) || bare ? null : <Text style={[styles.num, { color: triggered ? m.fg : colors.text }]}>{n}</Text>}
      {label && <Text style={[styles.label, { color: m.fg }]}>{label}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: radius.pill, borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.14)',
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  corner: { position: 'absolute', top: 8, right: 8, zIndex: 2 },
  hot: { borderColor: 'transparent' },
  num: { fontFamily: fonts.bold, fontSize: 11.5, lineHeight: 15 },
  label: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
});
