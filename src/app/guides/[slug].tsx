import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { backOr, browse } from '@/components/discover';
import { Card, Chip, EmptyState, Screen, SectionHeader, T, TopBar } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import {
  GUIDES,
  RING_STEPS,
  SHADE_GUIDE,
  VITOLA_GUIDE,
  guideBySlug,
  ringFeel,
  ringToMm,
  type GuideSection,
} from '@/data/guides';
import { minutesLabel } from '@/data/recommend';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';

const inCatalog = (pred: (c: (typeof CATALOG)[number]) => boolean) => CATALOG.filter(pred).length;
const MAX_LEN = Math.max(...VITOLA_GUIDE.map((v) => v.lengthMm));

export default function GuideScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const guide = guideBySlug(slug);

  if (!guide) {
    return (
      <Screen header={<TopBar title="Guide" onBack={backOr('/guides')} />}>
        <EmptyState
          icon="book-outline"
          title="Guide introuvable"
          body="Ce guide n’existe pas."
          action="Tous les guides"
          onAction={() => router.replace('/guides')}
        />
      </Screen>
    );
  }

  const idx = GUIDES.findIndex((g) => g.slug === guide.slug);
  const nextGuide = GUIDES[(idx + 1) % GUIDES.length];

  return (
    <Screen header={<TopBar title={guide.title} onBack={backOr('/guides')} />}>
      {/* Header */}
      <View style={styles.head}>
        <View style={styles.headIcon}>
          <Ionicons name={guide.icon} size={28} color={colors.onGold} />
        </View>
        <T variant="caption" style={{ color: colors.goldDeep }}>{guide.readMin} min de lecture</T>
        <T variant="hero">{guide.title}</T>
        <T variant="bodyMuted">{guide.intro}</T>
      </View>

      <View style={{ gap: spacing.md }}>
        {guide.sections.map((s) => (
          <SectionCard key={s.heading} s={s} />
        ))}
      </View>

      {guide.slug === 'formats' && <FormatsVisual />}
      {guide.slug === 'couleurs-de-cape' && <ShadesVisual />}
      {guide.slug === 'ring-gauge' && <RingVisual />}

      {/* Next guide: keeps the user moving forward */}
      <SectionHeader title="Guide suivant" />
      <Card
        style={styles.next}
        onPress={() => router.replace({ pathname: '/guides/[slug]', params: { slug: nextGuide.slug } })}>
        <Ionicons name={nextGuide.icon} size={22} color={colors.gold} />
        <View style={{ flex: 1 }}>
          <T variant="label">{nextGuide.title}</T>
          <T variant="small">{nextGuide.subtitle}</T>
        </View>
        <Ionicons name="arrow-forward" size={18} color={colors.gold} />
      </Card>
      <Pressable onPress={() => router.navigate('/guides')} style={styles.allLink} accessibilityRole="link">
        <Text style={styles.allText}>Tous les guides</Text>
      </Pressable>
    </Screen>
  );
}

function SectionCard({ s }: { s: GuideSection }) {
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={styles.secHead}>
        <View style={styles.secIcon}>
          <Ionicons name={s.icon} size={18} color={colors.gold} />
        </View>
        <T variant="h3" style={{ flex: 1 }}>{s.heading}</T>
      </View>
      {s.keyFact && (
        <View style={styles.fact}>
          <Text style={styles.factValue}>{s.keyFact.value}</Text>
          <T variant="small">{s.keyFact.label}</T>
        </View>
      )}
      {s.body && <T variant="body" style={{ color: colors.textMuted }}>{s.body}</T>}
      {s.bullets && (
        <View style={{ gap: spacing.sm }}>
          {s.bullets.map((b) => (
            <View key={b} style={styles.bullet}>
              <View style={styles.bulletDot} />
              <T variant="body" style={{ flex: 1 }}>{b}</T>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

function FormatsVisual() {
  return (
    <>
      <SectionHeader title="Les vitolas, à l’échelle" />
      <Card style={{ gap: spacing.lg }}>
        {VITOLA_GUIDE.map((v) => {
          const n = inCatalog((c) => c.vitola === v.name);
          return (
          <Pressable key={v.name} disabled={!n} onPress={() => browse({ vitola: v.name })} style={({ pressed }) => [{ gap: 6 }, pressed && { opacity: 0.7 }]}>
            <View style={styles.vHead}>
              <T variant="label">{v.name}{n ? <Text style={styles.vLink}>  {n} au catalogue ›</Text> : null}</T>
              <T variant="small">
                {v.lengthMm} mm × {v.ring} · {minutesLabel(v.minutes)}
              </T>
            </View>
            {/* Bar: width ∝ length, height ∝ ring gauge */}
            <View style={styles.vTrack}>
              <View
                style={[
                  styles.vBar,
                  { width: `${(v.lengthMm / MAX_LEN) * 100}%`, height: Math.round(v.ring / 4) },
                ]}>
                <View style={styles.vBand} />
                <View style={styles.vFoot} />
              </View>
            </View>
            <T variant="small" style={{ color: colors.textFaint }}>{v.note}</T>
          </Pressable>
          );
        })}
      </Card>
    </>
  );
}

function ShadesVisual() {
  return (
    <>
      <SectionHeader title="Du plus clair au plus foncé" />
      <View style={styles.gradientStrip}>
        {SHADE_GUIDE.map((s) => (
          <View key={s.shade} style={{ flex: 1, backgroundColor: wrapperColors[s.shade] }} />
        ))}
      </View>
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {SHADE_GUIDE.map((s, i) => (
          <Card
            key={s.shade}
            style={styles.shade}
            onPress={inCatalog((c) => c.wrapperShade === s.shade) ? () => browse({ shade: s.shade }) : undefined}>
            <View style={[styles.swatch, { backgroundColor: wrapperColors[s.shade] }]}>
              <Text style={styles.swatchNum}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="label">{s.shade}</T>
              <T variant="small" style={{ color: colors.text }}>{s.taste}</T>
              <T variant="small">{s.example}</T>
            </View>
          </Card>
        ))}
      </View>
    </>
  );
}

function RingVisual() {
  const [ring, setRing] = useState<number>(50);
  const mm = ringToMm(ring);
  return (
    <>
      <SectionHeader title="Comparez les diamètres" />
      <Card style={{ gap: spacing.lg, alignItems: 'center' }}>
        <View style={styles.bigCircleWrap}>
          <View style={[styles.circle, { width: ring * 2.6, height: ring * 2.6, borderRadius: ring * 1.3 }]}>
            <Text style={styles.circleRing}>{ring}</Text>
            <Text style={styles.circleMm}>{mm.toFixed(1).replace('.', ',')} mm</Text>
          </View>
        </View>
        <T variant="body" style={{ textAlign: 'center', color: colors.textMuted }}>{ringFeel(ring)}</T>
        <View style={styles.wrap}>
          {RING_STEPS.map((r) => (
            <Chip key={r} label={String(r)} selected={r === ring} onPress={() => setRing(r)} />
          ))}
        </View>
      </Card>

      <SectionHeader title="Toutes les tailles" />
      <Card>
        <View style={styles.circlesRow}>
          {RING_STEPS.map((r) => (
            <View key={r} style={{ alignItems: 'center', gap: 6 }}>
              <View
                style={[
                  styles.smallCircle,
                  { width: r * 0.9, height: r * 0.9, borderRadius: r * 0.45 },
                  r === ring && { backgroundColor: colors.gold },
                ]}
              />
              <Text style={[styles.smallLabel, r === ring && { color: colors.gold }]}>{r}</Text>
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.xl },
  headIcon: { width: 56, height: 56, borderRadius: 28, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  secIcon: { width: 36, height: 36, borderRadius: 18, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  fact: { backgroundColor: colors.goldSoft, borderRadius: radius.md, borderCurve: 'continuous', padding: spacing.md, gap: 2 },
  factValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.gold },
  bullet: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  bulletDot: { width: 6, height: 6, borderRadius: 3, borderCurve: 'continuous', backgroundColor: colors.gold, marginTop: 9 },
  next: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  allLink: { alignSelf: 'center', paddingVertical: spacing.lg, paddingHorizontal: spacing.xl },
  allText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.gold },
  vLink: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
  vHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  vTrack: { height: 16, justifyContent: 'center' },
  vBar: {
    backgroundColor: wrapperColors.Colorado,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  vBand: { width: 14, backgroundColor: colors.gold, marginRight: 18 },
  vFoot: { width: 5, backgroundColor: '#3a2b22' },
  gradientStrip: { flexDirection: 'row', height: 28, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  shade: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  swatch: { width: 40, height: 40, borderRadius: 20, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  swatchNum: { fontFamily: fonts.bold, fontSize: 13, color: '#fff' },
  bigCircleWrap: { height: 170, alignItems: 'center', justifyContent: 'center' },
  circle: { backgroundColor: wrapperColors.Colorado, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.gold },
  circleRing: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
  circleMm: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  circlesRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.sm },
  smallCircle: { backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.borderStrong },
  smallLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
});
