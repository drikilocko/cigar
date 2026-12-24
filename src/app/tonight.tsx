import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MatchBadge, backOr, browse, openCigar } from '@/components/discover';
import { Button, Card, Chip, Screen, SectionHeader, Segmented, T, TopBar, type IconName } from '@/components/ui';
import { catalogCandidates, caveCandidates, minutesLabel, recommend, type Prefs, type Scored } from '@/data/recommend';
import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import { Stagger } from '@/components/ui/stagger';
import { usePersisted } from '@/lib/use-persisted';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { Flavor, Strength } from '@/types';

type Time = '30' | '45' | '60' | '90';
type Mood = 'Puissant' | 'Doux' | 'Sucré' | 'Classique';
type Pairing = 'Café' | 'Rhum' | 'Whisky' | 'Rien';

const TIMES: { key: Time; label: string }[] = [
  { key: '30', label: '30 min' },
  { key: '45', label: '45 min' },
  { key: '60', label: '1 h' },
  { key: '90', label: '1 h 30+' },
];

const MOODS: { key: Mood; icon: IconName; strengths: Strength[]; flavors: Flavor[] }[] = [
  { key: 'Puissant', icon: 'flame', strengths: ['Moyenne-Corsée', 'Corsée'], flavors: ['Poivre', 'Cuir', 'Terre'] },
  { key: 'Doux', icon: 'leaf', strengths: ['Légère', 'Légère-Moyenne'], flavors: ['Crème', 'Miel', 'Noisette'] },
  { key: 'Sucré', icon: 'ice-cream', strengths: [], flavors: ['Caramel', 'Miel', 'Vanille', 'Cacao'] },
  { key: 'Classique', icon: 'ribbon', strengths: ['Moyenne'], flavors: ['Cèdre', 'Boisé', 'Cuir'] },
];

const PAIRINGS: { key: Pairing; icon: IconName; flavors: Flavor[] }[] = [
  { key: 'Café', icon: 'cafe', flavors: ['Café', 'Cacao', 'Noisette'] },
  { key: 'Rhum', icon: 'wine', flavors: ['Caramel', 'Fruits secs', 'Vanille', 'Cacao'] },
  { key: 'Whisky', icon: 'beer', flavors: ['Boisé', 'Cuir', 'Épices', 'Terre'] },
  { key: 'Rien', icon: 'water', flavors: [] },
];

export default function Tonight() {
  const items = useStore((s) => s.items);
  // The last answers are remembered: most evenings look alike.
  const [answers, setAnswers] = usePersisted<Answers>('tonight', DEFAULT_ANSWERS);
  const { time, mood, pairing } = answers;
  const answer = (patch: Partial<Answers>) => setAnswers({ ...answers, ...patch });
  const [shown, setShownRaw] = useState(false);
  const [everShown, setEverShown] = useState(false);
  const setShown = (v: boolean) => {
    if (v) setEverShown(true);
    setShownRaw(v);
  };

  const cave = useMemo(() => caveCandidates(items), [items]);
  const fromCave = cave.length > 0;

  const picks = useMemo<Scored[]>(() => {
    if (!shown) return [];
    const m = MOODS.find((x) => x.key === mood);
    const p = PAIRINGS.find((x) => x.key === pairing)!;
    const prefs: Prefs = {
      maxMinutes: time === '90' ? undefined : Number(time),
      durations: time === '90' ? ['long'] : undefined,
      strengths: m?.strengths.length ? m.strengths : undefined,
      flavors: [...new Set([...(m?.flavors ?? []), ...p.flavors])],
      preferResting: true,
    };
    if (!prefs.flavors?.length) delete prefs.flavors;
    const owned = new Set(items.map((i) => i.catalogId).filter((x): x is string => !!x));
    const pool = fromCave ? cave : catalogCandidates(owned);
    return recommend(pool, prefs, 3);
  }, [shown, mood, pairing, time, items, cave, fromCave]);

  const [best, ...alts] = picks;

  return (
    <Screen reveal={false} header={<TopBar title="Que fumer ce soir ?" onBack={shown ? () => setShown(false) : backOr('/')} />}>
      {!shown ? (
        <Stagger key="ask" dir={everShown ? -1 : 0}>
          <View style={styles.intro}>
            <View style={styles.moon}>
              <Ionicons name="moon" size={26} color={colors.onGold} />
            </View>
            <T variant="h1" style={{ textAlign: 'center' }}>Votre soirée</T>
          </View>

          <SectionHeader title="Temps" />
          <Segmented options={TIMES} value={time} onChange={(t) => answer({ time: t })} />

          <SectionHeader title="Humeur" />
          <View style={styles.wrap}>
            {MOODS.map((m) => (
              <Chip key={m.key} label={m.key} icon={m.icon} selected={mood === m.key} onPress={() => answer({ mood: mood === m.key ? null : m.key })} />
            ))}
          </View>

          <SectionHeader title="Accord" />
          <View style={styles.wrap}>
            {PAIRINGS.map((p) => (
              <Chip key={p.key} label={p.key} icon={p.icon} selected={pairing === p.key} onPress={() => answer({ pairing: p.key })} />
            ))}
          </View>

          <Button label="Me proposer un cigare" icon="sparkles" size="lg" style={{ marginTop: spacing.xxl }} onPress={() => setShown(true)} />
        </Stagger>
      ) : (
        <Stagger key="result" dir={1}>
          {best ? (
            <>
              <T variant="caption" style={{ marginTop: spacing.lg }}>
                {[fromCave ? 'Dans votre cave' : 'Suggestion', TIMES.find((t) => t.key === time)!.label, mood, pairing !== 'Rien' ? pairing : null]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
              <Hero r={best} fromCave={fromCave} answers={answers} />

              {alts.length > 0 && (
                <>
                  <SectionHeader title="Autres idées" />
                  <View style={{ gap: spacing.sm }}>
                    {alts.map((r) => (
                      <AltRow key={r.c.key} r={r} />
                    ))}
                  </View>
                </>
              )}
            </>
          ) : (
            <Card style={{ marginTop: spacing.lg, gap: spacing.sm }}>
              <T variant="label">Aucune suggestion</T>
              <T variant="small">Modifiez vos critères ou parcourez le catalogue.</T>
              <Button label="Parcourir le catalogue" icon="grid-outline" variant="secondary" onPress={() => browse({ all: '1' })} />
            </Card>
          )}

          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl }}>
            <Button label="Modifier" icon="options-outline" variant="secondary" style={{ flex: 1 }} onPress={() => setShown(false)} />
            <Button label="Assistant complet" icon="sparkles-outline" variant="ghost" style={{ flex: 1 }} onPress={() => router.push('/finder')} />
          </View>
        </Stagger>
      )}
    </Screen>
  );
}

type Answers = { time: Time; mood: Mood | null; pairing: Pairing };
const DEFAULT_ANSWERS: Answers = { time: '60', mood: null, pairing: 'Rien' };

/** "Je le fume": the form opens with tonight's answers (duration, pairing) instead of asking again. */
const smokeParams = (a: Answers) => ({ duration: a.time, pairing: a.pairing === 'Rien' ? 'none' : a.pairing });

const openCandidate = (r: Scored) =>
  r.c.kind === 'item'
    ? router.push({ pathname: '/item/[id]', params: { id: r.c.id } })
    : openCigar(r.c.id);

function Hero({ r, fromCave, answers }: { r: Scored; fromCave: boolean; answers: Answers }) {
  const { c } = r;
  return (
    <Card padded={false} style={styles.hero} onPress={() => openCandidate(r)}>
      <View style={styles.heroArt}>
        <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        <LinearGradient colors={['rgba(8,6,4,0.3)', 'rgba(8,6,4,0.76)']} style={StyleSheet.absoluteFill} />
        <View style={styles.heroBadge}>
          <MatchBadge match={r.match} />
        </View>
      </View>
      <View style={{ padding: spacing.xl, gap: spacing.sm }}>
        <T variant="hero">{c.brand}</T>
        <T variant="h3" style={{ color: colors.textMuted }}>{c.line}</T>
        <T variant="small">
          {[c.vitola, minutesLabel(c.minutes), c.strength, c.stock != null ? `${c.stock} en stock` : null].filter(Boolean).join(' · ')}
        </T>
        {r.reasons.length > 0 && (
          <>
            <View style={[styles.wrap, { gap: 6, marginTop: spacing.sm }]}>
              {r.reasons.map((x) => (
                <View key={x} style={styles.reason}>
                  <Ionicons name="checkmark" size={12} color={colors.success} />
                  <Text style={styles.reasonText}>{x}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        {fromCave ? (
          <Button
            label="Je le fume"
            icon="flame"
            size="lg"
            style={{ marginTop: spacing.md }}
            onPress={() => router.push({ pathname: '/log/new', params: { itemId: c.id, ...smokeParams(answers) } })}
          />
        ) : (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {/* Bought at the lounge tonight: log it directly, the cave can wait. */}
            <Button
              label="Je le fume"
              icon="flame"
              size="lg"
              onPress={() => router.push({ pathname: '/log/new', params: { catalogId: c.id, ...smokeParams(answers) } })}
            />
            {/* The card itself opens the fiche. */}
            <Button
              label="Ajouter à ma cave"
              icon="add"
              variant="secondary"
              onPress={() => router.push({ pathname: '/item/new', params: { catalogId: c.id } })}
            />
          </View>
        )}
      </View>
    </Card>
  );
}

function AltRow({ r }: { r: Scored }) {
  const { c } = r;
  return (
    <Card style={styles.alt} onPress={() => openCandidate(r)}>
      <View style={[styles.altArt, { backgroundColor: (wrapperColors[c.wrapperShade] ?? '#555') + '33' }]}>
        <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        <LinearGradient colors={['rgba(8,6,4,0.25)', 'rgba(8,6,4,0.68)']} style={StyleSheet.absoluteFill} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.brand} numberOfLines={1}>{c.brand}</Text>
        <T variant="small" numberOfLines={1}>
          {c.line} · {minutesLabel(c.minutes)}
        </T>
      </View>
      <MatchBadge match={r.match} />
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xxl, marginBottom: spacing.lg },
  moon: { width: 60, height: 60, borderRadius: 30, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  hero: { overflow: 'hidden', marginTop: spacing.sm, borderColor: colors.goldDeep },
  heroArt: { height: 180, alignItems: 'center', justifyContent: 'center' },
  heroBadge: { position: 'absolute', top: spacing.md, right: spacing.md, backgroundColor: colors.bg, borderRadius: radius.pill },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  metaText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.gold },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.successSoft,
  },
  reasonText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.text },
  alt: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  altArt: { width: 56, height: 56, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
});
