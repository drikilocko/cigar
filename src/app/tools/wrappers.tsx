import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { backOr, browse } from '@/components/discover';
import { Card, CigarArt, Screen, T, TopBar } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import { SHADE_GUIDE } from '@/data/guides';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';

export default function Wrappers() {
  return (
    <Screen header={<TopBar title="Couleurs de cape" onBack={backOr('/tools')} />}>
      <View style={{ gap: 4, marginTop: spacing.md, marginBottom: spacing.md }}>
        <T variant="h1">Du plus clair au plus foncé</T>
        <T variant="bodyMuted">La couleur de la cape annonce le goût, pas forcément la force.</T>
      </View>
      <View style={styles.strip}>
        {SHADE_GUIDE.map((s) => (
          <View key={s.shade} style={{ flex: 1, backgroundColor: wrapperColors[s.shade] }} />
        ))}
      </View>
      <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
        {SHADE_GUIDE.map((s, i) => {
          const n = CATALOG.filter((c) => c.wrapperShade === s.shade).length;
          return (
            <Card key={s.shade} padded={false} style={styles.card} onPress={n ? () => browse({ shade: s.shade }) : undefined}>
              <View style={[styles.art, { backgroundColor: wrapperColors[s.shade] }]}>
                <View style={{ transform: [{ rotate: '-18deg' }] }}>
                  <CigarArt shade={s.shade} width={92} />
                </View>
                <Text style={styles.num}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 4, padding: spacing.md }}>
                <Text style={styles.name}>{s.shade}</Text>
                <T variant="small" style={{ color: colors.text }}>{s.taste}</T>
                <T variant="small">{s.example}</T>
                {n > 0 && (
                  <View style={styles.link}>
                    <Text style={styles.linkText}>{n} cigare{n > 1 ? 's' : ''} au catalogue</Text>
                    <Ionicons name="arrow-forward" size={13} color={colors.gold} />
                  </View>
                )}
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', height: 28, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  card: { flexDirection: 'row', overflow: 'hidden' },
  art: { width: 96, alignItems: 'center', justifyContent: 'center' },
  num: { position: 'absolute', top: 6, left: 8, fontFamily: fonts.bold, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  name: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.text },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  linkText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
});
