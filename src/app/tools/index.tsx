import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { backOr } from '@/components/discover';
import { Card, Row, Screen, SectionHeader, T, TopBar, type IconName } from '@/components/ui';
import { colors, spacing } from '@/theme';

type Item = { icon: IconName; label: string; value?: string; href: Href };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Infos cigare',
    items: [
      { icon: 'school-outline', label: 'Cigare 101', value: 'Guides', href: '/guides' },
      { icon: 'resize-outline', label: 'Formes de cigares', href: '/tools/shapes' },
      { icon: 'color-palette-outline', label: 'Couleurs de cape', href: '/tools/wrappers' },
      { icon: 'ellipse-outline', label: 'Jauge de diamètre', value: 'Mesurer', href: '/tools/ring-gauge' },
    ],
  },
  {
    title: 'Top cigares',
    items: [
      { icon: 'trophy-outline', label: 'Les mieux notés', href: '/tools/top-rated' },
      { icon: 'scan-outline', label: 'Les plus scannés', href: '/tools/top-scanned' },
      { icon: 'sparkles-outline', label: 'Trouver le cigare parfait', href: '/finder' },
      { icon: 'moon-outline', label: 'Que fumer ce soir ?', href: '/tonight' },
    ],
  },
  {
    title: 'Application',
    items: [
      { icon: 'chatbubble-ellipses-outline', label: 'Feedback', href: '/tools/feedback' },
      { icon: 'information-circle-outline', label: 'À propos', href: { pathname: '/tools/about', params: { tab: 'about' } } },
      { icon: 'document-text-outline', label: 'Conditions d’utilisation', href: { pathname: '/tools/about', params: { tab: 'terms' } } },
      { icon: 'lock-closed-outline', label: 'Confidentialité', href: { pathname: '/tools/about', params: { tab: 'privacy' } } },
    ],
  },
];

export default function Tools() {
  return (
    <Screen header={<TopBar title="Outils" onBack={backOr('/discover')} />}>
      <View style={styles.head}>
        <View style={styles.headIcon}>
          <Ionicons name="construct" size={24} color={colors.onGold} />
        </View>
        <T variant="h1">Outils & guides</T>
        <T variant="bodyMuted">Tout pour mieux choisir, mesurer et comprendre vos cigares.</T>
      </View>
      {GROUPS.map((g) => (
        <View key={g.title}>
          <SectionHeader title={g.title} />
          <Card style={{ paddingVertical: spacing.xs }}>
            {g.items.map((it, i) => (
              <Row
                key={it.label}
                icon={it.icon}
                label={it.label}
                value={it.value}
                last={i === g.items.length - 1}
                onPress={() => router.push(it.href)}
              />
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginTop: spacing.md },
  headIcon: { width: 52, height: 52, borderRadius: 26, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
});
