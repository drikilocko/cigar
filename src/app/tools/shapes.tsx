import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { backOr, browse } from '@/components/discover';
import { Card, Screen, T, TopBar } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import { VITOLA_GUIDE } from '@/data/guides';
import { minutesLabel } from '@/data/recommend';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';

const MAX_LEN = Math.max(...VITOLA_GUIDE.map((v) => v.lengthMm));
const FIGURADO = new Set(['Torpedo', 'Belicoso', 'Perfecto']);

export default function Shapes() {
  return (
    <Screen header={<TopBar title="Formes de cigares" onBack={backOr('/tools')} />}>
      <View style={{ gap: 4, marginTop: spacing.md, marginBottom: spacing.lg }}>
        <T variant="h1">Les vitolas</T>
        <T variant="bodyMuted">Dessinées à l’échelle : longueur et épaisseur (ring) réelles. Touchez un format pour voir les cigares correspondants.</T>
      </View>
      <View style={{ gap: spacing.sm }}>
        {VITOLA_GUIDE.map((v) => {
          const n = CATALOG.filter((c) => c.vitola === v.name).length;
          const lo = Math.round(v.lengthMm * 0.93);
          const hi = Math.round(v.lengthMm * 1.07);
          return (
            <Card key={v.name} style={{ gap: spacing.sm }} onPress={n ? () => browse({ vitola: v.name }) : undefined}>
              <View style={styles.head}>
                <Text style={styles.name}>{v.name}</Text>
                <T variant="small">{minutesLabel(v.minutes)}</T>
                {n > 0 && (
                  <View style={styles.count}>
                    <Text style={styles.countText}>{n}</Text>
                    <Ionicons name="chevron-forward" size={12} color={colors.gold} />
                  </View>
                )}
              </View>
              <CigarBar lengthMm={v.lengthMm} ring={v.ring} pointed={FIGURADO.has(v.name)} perfecto={v.name === 'Perfecto'} />
              <T variant="small" style={{ color: colors.text }}>{v.note}</T>
              <T variant="small">
                Typiquement {lo}–{hi} mm · ring {v.ring - 2}–{v.ring + 2}
              </T>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

/** Horizontal cigar: width ∝ length, height ∝ ring gauge, with a band near the head. */
function CigarBar({ lengthMm, ring, pointed, perfecto }: { lengthMm: number; ring: number; pointed?: boolean; perfecto?: boolean }) {
  const h = Math.round(ring / 3.2);
  return (
    <View style={styles.track}>
      <View
        style={[
          styles.bar,
          {
            width: `${(lengthMm / MAX_LEN) * 100}%`,
            height: h,
            borderTopRightRadius: pointed ? h : h / 3,
            borderBottomRightRadius: pointed ? h : h / 3,
            borderTopLeftRadius: perfecto ? h : 3,
            borderBottomLeftRadius: perfecto ? h : 3,
          },
        ]}>
        <View style={styles.foot} />
        <View style={{ flex: 1 }} />
        <View style={styles.band} />
        <View style={{ width: '9%' }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontFamily: fonts.displaySemi, fontSize: 17, color: colors.text },
  count: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.goldSoft },
  countText: { fontFamily: fonts.bold, fontSize: 11, color: colors.gold },
  track: { height: 26, justifyContent: 'center' },
  bar: { backgroundColor: wrapperColors.Colorado, flexDirection: 'row', overflow: 'hidden', borderCurve: 'continuous' },
  foot: { width: 5, backgroundColor: '#3a2b22' },
  band: { width: 14, backgroundColor: colors.gold },
});
