import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { backOr } from '@/components/discover';
import { Card, Screen, SectionHeader, T, TopBar } from '@/components/ui';
import { AMBIENCE_IMAGES } from '@/data/editorial-images';
import { GUIDES } from '@/data/guides';
import { useIsDesktop } from '@/lib/layout';
import { colors, spacing } from '@/theme';

export default function GuidesIndex() {
  const desktop = useIsDesktop();
  return (
    <Screen header={<TopBar title="Guides" onBack={backOr('/cigares?view=explore')} />}>
      <View style={[{ gap: spacing.md, marginTop: spacing.lg }, desktop && styles.grid]}>
        {GUIDES.map((g, index) => (
          <Card
            key={g.slug}
            style={[styles.card, desktop && styles.cardDesktop]}
            onPress={() => router.push({ pathname: '/guides/[slug]', params: { slug: g.slug } })}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image
                source={AMBIENCE_IMAGES.guides[index % AMBIENCE_IMAGES.guides.length]}
                style={[StyleSheet.absoluteFill, styles.cardImage]}
                contentFit="cover"
                transition={200}
              />
              <LinearGradient
                colors={['rgba(8,6,4,0.48)', 'rgba(8,6,4,0.72)']}
                style={StyleSheet.absoluteFill}
              />
            </View>
            <View style={styles.icon}>
              <Ionicons name={g.icon} size={24} color={colors.gold} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <T variant="h3">{g.title}</T>
              <T variant="small">{g.readMin} min</T>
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
        <T variant="h3" style={{ flex: 1, minWidth: 0 }}>Outils</T>
        <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xl,
  },
  cardImage: { opacity: 0.62 },
  // PC: two columns of guide cards.
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cardDesktop: { width: '49.4%' },
  icon: { width: 52, height: 52, borderRadius: 26, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
