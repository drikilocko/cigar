import { StyleSheet, Text, View } from 'react-native';

import { money } from '@/lib/format';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Settings } from '@/types';

/** The price, front and centre on every scan result: per cigar, and the box when known. */
export function PriceBlock({ unit, box, count, currency, estimate }: { unit: number; box: number; count: number; currency: Settings['currency']; estimate: boolean }) {
  return (
    <View style={styles.wrap} accessibilityLabel={unit > 0 ? `Prix ${money(unit, currency)} par cigare` : 'Prix inconnu'}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.label}>{estimate ? 'Prix estimé' : 'Prix de référence'}</Text>
        <Text style={styles.value} numberOfLines={1}>
          {unit > 0 ? `${estimate ? '≈ ' : ''}${money(unit, currency)}` : 'Prix inconnu'}
          {unit > 0 && <Text style={styles.unit}> / cigare</Text>}
        </Text>
      </View>
      {box > 0 && (
        <View style={styles.box}>
          <Text style={styles.label}>{count > 0 ? `Boîte de ${count}` : 'Boîte'}</Text>
          <Text style={styles.boxValue} numberOfLines={1}>{`${estimate ? '≈ ' : ''}${money(box, currency)}`}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: 'rgba(230,186,108,0.10)',
  },
  label: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  value: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.gold },
  unit: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  box: { alignItems: 'flex-end', flexShrink: 0 },
  boxValue: { fontFamily: fonts.bold, fontSize: 17, color: colors.text, marginTop: 2 },
});
