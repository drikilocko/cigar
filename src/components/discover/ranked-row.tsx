import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Card, Stars, T } from '@/components/ui';
import { colors, fonts, spacing } from '@/theme';
import type { CatalogCigar, Settings } from '@/types';

import { CatalogRow, openCigar } from './index';

/** Below this width the 56 px art tile leaves the text column ~100 px: drop it. */
const COMPACT_MAX = 360;

/** Ranked catalog row (#1, #2…) with a custom right-hand metric. Tap → cigar detail. */
export function RankedRow({
  rank,
  cigar,
  currency,
  metric,
  hint,
}: {
  rank: number;
  cigar: CatalogCigar;
  currency: Settings['currency'];
  metric: string;
  hint: string;
}) {
  const podium = rank <= 3;
  const compact = useWindowDimensions().width < COMPACT_MAX;
  const right = (
    <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
      <Text style={styles.metric}>{metric}</Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
  return (
    <View style={styles.wrap}>
      <Text style={[styles.rank, podium && { color: colors.gold }, compact && { width: 20, fontSize: 18 }]}>{rank}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        {compact ? (
          // Same content as CatalogRow minus the art tile, so "line · vitola" gets the width.
          <Card style={styles.row} onPress={() => openCigar(cigar.id)}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.brand} numberOfLines={2}>{cigar.brand}</Text>
              <T variant="small" numberOfLines={2}>{cigar.line} · {cigar.vitola}</T>
              <Stars value={cigar.rating} size={11} />
            </View>
            {right}
          </Card>
        ) : (
          <CatalogRow cigar={cigar} currency={currency} right={right} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: { width: 24, textAlign: 'center', fontFamily: fonts.display, fontSize: 20, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: spacing.md },
  brand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  metric: { fontFamily: fonts.bold, fontSize: 16, color: colors.gold },
  hint: { fontFamily: fonts.medium, fontSize: 10, color: colors.textFaint },
});
