import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MatchBadge, OptionCard, StepProgress, browse, openCigar } from '@/components/discover';
import { Banner, Button, Card, Chip, EmptyState, Screen, T, TopBar, type IconName } from '@/components/ui';
import {
  catalogCandidates,
  caveCandidates,
  minutesLabel,
  recommend,
  type Duration,
  type Scored,
} from '@/data/recommend';
import { Stagger } from '@/components/ui/stagger';
import { stockOf, useStore } from '@/store';
import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import { FLAVORS, type Flavor, type Strength } from '@/types';

type Source = 'new' | 'cave';
type Force = 'light' | 'medium' | 'full';

const FORCES: { key: Force; title: string; body: string; icon: IconName; map: Strength[] }[] = [
  { key: 'light', title: 'Légère', body: 'Doux, crémeux, idéal pour débuter', icon: 'leaf-outline', map: ['Légère', 'Légère-Moyenne'] },
  { key: 'medium', title: 'Moyenne', body: 'Équilibré, aromatique, sans excès', icon: 'partly-sunny-outline', map: ['Moyenne'] },
  { key: 'full', title: 'Corsée', body: 'Riche, poivré, intense en bouche', icon: 'flame-outline', map: ['Moyenne-Corsée', 'Corsée'] },
];

const DURATIONS: { key: Duration; title: string; body: string; icon: IconName }[] = [
  { key: 'short', title: 'Court · moins de 45 min', body: 'Petit corona, corona, perfecto', icon: 'cafe-outline' },
  { key: 'medium', title: 'Moyen · 45 à 75 min', body: 'Robusto, belicoso, toro', icon: 'time-outline' },
  { key: 'long', title: 'Long · plus de 75 min', body: 'Churchill, gordo, grands modules', icon: 'hourglass-outline' },
];

const STEP_LABELS = ['Source', 'Force', 'Saveurs', 'Durée'];
const TOTAL = STEP_LABELS.length;

const toggle = <K,>(arr: K[], k: K) => (arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]);

export default function Finder() {
  const insets = useSafeAreaInsets();
  const items = useStore((s) => s.items);

  const params = useLocalSearchParams<{ source?: string }>();
  const [step, setStepRaw] = useState(0);
  const [dir, setDir] = useState(0);
  const setStep = (n: number | ((s: number) => number)) =>
    setStepRaw((cur) => {
      const v = typeof n === 'function' ? n(cur) : n;
      setDir(v >= cur ? 1 : -1);
      return v;
    });
  const [source, setSource] = useState<Source>(params.source === 'cave' ? 'cave' : 'new');
  const [forces, setForces] = useState<Force[]>([]);
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [durations, setDurations] = useState<Duration[]>([]);

  const caveCount = useMemo(() => items.filter((i) => stockOf(i) > 0).length, [items]);
  const done = step >= TOTAL;

  const results = useMemo<Scored[]>(() => {
    if (!done) return [];
    const owned = new Set(items.map((i) => i.catalogId).filter((x): x is string => !!x));
    const pool = source === 'cave' ? caveCandidates(items) : catalogCandidates(owned);
    const strengths = FORCES.filter((f) => forces.includes(f.key)).flatMap((f) => f.map);
    return recommend(pool, { strengths, flavors, durations, preferResting: source === 'cave' }, 10);
  }, [done, items, source, forces, flavors, durations]);

  const optional = step > 0 && step < TOTAL;
  const stepHasValue = step === 1 ? forces.length > 0 : step === 2 ? flavors.length > 0 : step === 3 ? durations.length > 0 : true;

  const next = () => setStep((s) => Math.min(TOTAL, s + 1));
  const back = () =>
    step === 0 ? (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'explore' } })) : setStep((s) => s - 1);
  const restart = () => {
    setForces([]);
    setFlavors([]);
    setDurations([]);
    setStep(0);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen
        // Each step runs its own cascade (Stagger), the page-level reveal would play it twice.
        reveal={false}
        header={
          <View style={{ backgroundColor: colors.bg }}>
            <TopBar title="Cigare parfait" onBack={back} />
            {!done && (
              <View style={styles.progressWrap}>
                <StepProgress step={step} total={TOTAL} label={STEP_LABELS[step]} />
              </View>
            )}
          </View>
        }>
        {step === 0 && (
          <StepHead key={step} dir={dir} title="Que cherchez-vous ?">
            <OptionCard
              title="Nouveaux cigares à essayer"
              body="Des références du catalogue absentes de votre cave"
              icon="compass-outline"
              selected={source === 'new'}
              onPress={() => {
                setSource('new');
                next(); // single choice: move on straight away
              }}
            />
            <OptionCard
              title="Dans ma cave"
              body={caveCount ? `${caveCount} référence${caveCount > 1 ? 's' : ''} en stock` : 'Votre cave est vide pour le moment'}
              icon="archive-outline"
              selected={source === 'cave'}
              onPress={() => {
                if (!caveCount) return;
                setSource('cave');
                next();
              }}
            />
            {caveCount === 0 && (
              <Banner icon="information-circle" text="Ajoutez des cigares à votre cave pour pouvoir y chercher." />
            )}
          </StepHead>
        )}

        {step === 1 && (
          <StepHead key={step} dir={dir} title="Quelle force ?" body="Facultatif.">
            {FORCES.map((f) => (
              <OptionCard
                key={f.key}
                title={f.title}
                body={f.body}
                icon={f.icon}
                selected={forces.includes(f.key)}
                onPress={() => setForces((x) => toggle(x, f.key))}
              />
            ))}
          </StepHead>
        )}

        {step === 2 && (
          <StepHead key={step} dir={dir} title="Quelles saveurs ?" body="Deux ou trois suffisent.">
            <View style={styles.wrap}>
              {FLAVORS.map((f) => (
                <Chip key={f} label={f} selected={flavors.includes(f)} onPress={() => setFlavors((x) => toggle(x, f))} />
              ))}
            </View>
          </StepHead>
        )}

        {step === 3 && (
          <StepHead key={step} dir={dir} title="Combien de temps ?" body="Facultatif.">
            {DURATIONS.map((d) => (
              <OptionCard
                key={d.key}
                title={d.title}
                body={d.body}
                icon={d.icon}
                selected={durations.includes(d.key)}
                onPress={() => setDurations((x) => toggle(x, d.key))}
              />
            ))}
          </StepHead>
        )}

        {done && (
          <Stagger key="results" dir={dir} style={{ gap: spacing.md }}>
            <View style={{ gap: 4, marginTop: spacing.md }}>
              <T variant="caption" style={{ color: colors.goldDeep }}>
                {source === 'cave' ? 'Dans votre cave' : 'À découvrir'}
              </T>
              <T variant="h1">Vos recommandations</T>
              <View style={[styles.wrap, { marginTop: spacing.sm }]}>
                {FORCES.filter((f) => forces.includes(f.key)).map((f) => (
                  <Chip key={f.key} label={f.title} icon="flame-outline" />
                ))}
                {flavors.map((f) => (
                  <Chip key={f} label={f} />
                ))}
                {durations.map((d) => (
                  <Chip key={d} label={DURATIONS.find((x) => x.key === d)!.title.split(' · ')[0]} icon="time-outline" />
                ))}
              </View>
            </View>

            {results.length === 0 ? (
              <EmptyState
                icon="search"
                title="Aucun résultat"
                body="Élargissez vos critères pour voir plus de cigares."
                action="Recommencer"
                onAction={restart}
              />
            ) : null}
            {results.length === 0 ? (
              <Button label="Parcourir tout le catalogue" icon="grid-outline" variant="ghost" onPress={() => browse({ all: '1' })} />
            ) : (
              results.map((r, i) => <ResultCard key={r.c.key} r={r} top={i === 0} />)
            )}
          </Stagger>
        )}
      </Screen>

      {/* Sticky footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {done ? (
          <>
            <Button label="Affiner" icon="options-outline" variant="secondary" style={{ flex: 1 }} onPress={() => setStep(1)} />
            <Button label="Recommencer" icon="refresh" style={{ flex: 1 }} onPress={restart} />
          </>
        ) : (
          <>
            {/* Step 1: the top bar already goes back, one clear action is enough. */}
            {step > 0 && <Button label="Retour" variant="secondary" style={{ flex: 1 }} onPress={back} />}
            {optional && !stepHasValue ? (
              <Button label={step === TOTAL - 1 ? 'Passer et voir' : 'Passer'} variant="ghost" style={{ flex: 1.4 }} onPress={next} />
            ) : (
              <Button
                label={step === TOTAL - 1 ? 'Voir les résultats' : 'Suivant'}
                icon={step === TOTAL - 1 ? 'sparkles' : 'arrow-forward'}
                style={{ flex: 1.4 }}
                onPress={next}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
}

/** One wizard step: title, hint and options cascade in from the side of travel (Suivant → right, Retour → left). */
function StepHead({ title, body, dir, children }: { title: string; body?: string; dir: number; children: ReactNode }) {
  return (
    <Stagger dir={dir} style={{ gap: spacing.md, marginTop: spacing.lg }}>
      <T variant="h1">{title}</T>
      {!!body && <T variant="bodyMuted" style={{ marginBottom: spacing.sm }}>{body}</T>}
      {children}
    </Stagger>
  );
}

function ResultCard({ r, top }: { r: Scored; top: boolean }) {
  const { c } = r;
  const open = () =>
    c.kind === 'item'
      ? router.push({ pathname: '/item/[id]', params: { id: c.id } })
      : openCigar(c.id);
  return (
    <Card onPress={open} style={[styles.result, top && styles.resultTop]}>
      <View style={styles.resultHead}>
        <View style={[styles.art, { backgroundColor: (wrapperColors[c.wrapperShade] ?? '#555') + '33' }]}>
          <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {top && <T variant="caption" style={{ color: colors.gold }}>Meilleur choix</T>}
          <Text style={styles.brand} numberOfLines={1}>{c.brand}</Text>
          <T variant="small" numberOfLines={1}>
            {c.line} · {c.vitola} · {minutesLabel(c.minutes)}
          </T>
        </View>
        <MatchBadge match={r.match} />
      </View>
      {r.reasons.length > 0 && (
        <View style={[styles.wrap, { marginTop: spacing.md, gap: 6 }]}>
          {r.reasons.map((x) => (
            <View key={x} style={styles.reason}>
              <Ionicons name="checkmark" size={12} color={colors.success} />
              <Text style={styles.reasonText}>{x}</Text>
            </View>
          ))}
        </View>
      )}
      {c.kind === 'item' && (
        <Button
          label="Je le fume"
          icon="flame"
          size="sm"
          variant={top ? 'primary' : 'secondary'}
          style={{ marginTop: spacing.md }}
          onPress={() => router.push({ pathname: '/log/new', params: { itemId: c.id } })}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  progressWrap: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.bgElevated,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  result: { gap: 0 },
  resultTop: { borderColor: colors.goldDeep, backgroundColor: '#211B14' },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  art: { width: 58, height: 58, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brand: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.text },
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
});
