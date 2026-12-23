import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { backOr } from '@/components/discover';
import { Card, Screen, SectionHeader, T, TopBar } from '@/components/ui';
import { GUIDES } from '@/data/guides';
import { colors, spacing } from '@/theme';

export default function GuidesIndex() {
  return (
    <Screen header={<TopBar title="Guides" onBack={backOr('/discover')} />}>
      <View style={{ gap: 4, marginTop: spacing.md, marginBottom: spacing.xl }}>
        <T variant="h1">Apprendre le cigare</T>
        <T variant="bodyMuted">L’essentiel pour choisir, préparer et apprécier chaque cigare.</T>
      </View>
      <View style={{ gap: spacing.md }}>
        {GUIDES.map((g, i) => (
          <Card
            key={g.slug}
            style={styles.card}
            onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: g.slug } })}>
            <View style={styles.icon}>
              <Ionicons name={g.icon} size={24} color={colors.gold} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T variant="caption">Guide {i + 1} · {g.readMin} min de lecture</T>
              <T variant="h3">{g.title}</T>
              <T variant="small">{g.subtitle}</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Card>
        ))}
      </View>

      <SectionHeader title="Aller plus loin" />
      <Card style={styles.card} onPress={() => router.push('/tools')}>
        <View style={styles.icon}>
          <Ionicons name="construct-outline" size={24} color={colors.gold} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T variant="h3">Outils</T>
          <T variant="small">Jauge de diamètre, formes, couleurs de cape, classements</T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  icon: { width: 52, height: 52, borderRadius: 26, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
