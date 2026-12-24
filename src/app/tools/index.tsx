import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { backOr } from '@/components/discover';
import { Card, Row, Screen, SectionHeader, TopBar, type IconName } from '@/components/ui';
import { useIsDesktop } from '@/lib/layout';
import { spacing } from '@/theme';

type Item = { icon: IconName; label: string; value?: string; href: Href };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Infos cigare',
    items: [
      { icon: 'school-outline', label: 'Cigare 101', href: '/guides' },
      { icon: 'resize-outline', label: 'Formes de cigares', href: '/tools/shapes' },
      { icon: 'color-palette-outline', label: 'Couleurs de cape', href: '/tools/wrappers' },
      { icon: 'ellipse-outline', label: 'Jauge de diamètre', href: '/tools/ring-gauge' },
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
  const desktop = useIsDesktop();
  return (
    <Screen header={<TopBar title="Outils" onBack={backOr('/cigares?view=explore')} />}>
      {/* PC: the three groups side by side instead of 1400-px-wide rows. */}
      <View style={desktop ? { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl } : undefined}>
      {GROUPS.map((g, gi) => (
        <View key={g.title} style={[(gi === 0 || desktop) && { marginTop: -spacing.lg }, desktop && { flex: 1, minWidth: 0 }]}>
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
      </View>
    </Screen>
  );
}
