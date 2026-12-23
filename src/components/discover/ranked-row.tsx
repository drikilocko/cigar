import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';
import type { CatalogCigar, Settings } from '@/types';

import { CatalogRow } from './index';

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
  return (
    <View style={styles.wrap}>
      <Text style={[styles.rank, podium && { color: colors.gold }]}>{rank}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <CatalogRow
          cigar={cigar}
          currency={currency}
          right={
            <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
              <Text style={styles.metric}>{metric}</Text>
              <Text style={styles.hint}>{hint}</Text>
            </View>
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rank: { width: 24, textAlign: 'center', fontFamily: fonts.display, fontSize: 20, color: colors.textMuted },
  metric: { fontFamily: fonts.bold, fontSize: 16, color: colors.gold },
  hint: { fontFamily: fonts.medium, fontSize: 11, color: colors.textFaint },
});
