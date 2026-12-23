import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocationCapture, type CaptureState } from '@/components/journal/location-capture';
import { DURATIONS, PAIRINGS, SUB_RATINGS, durationLabel, timeLabel } from '@/components/journal/meta';
import { Banner, Button, Card, Chip, CigarThumb, SectionHeader, Stars, T, tap } from '@/components/ui';
import { CATALOG, catalogById } from '@/data/catalog';
import { shortDate } from '@/lib/format';
import { locateSession } from '@/lib/location';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import { FLAVORS, type Flavor, type GeoPlace, type SubRatings, type WrapperShade } from '@/types';

type Pick = { itemId?: string; catalogId?: string; name: string; shade: WrapperShade; sub?: string; stock?: number };

const WHEN = [
  { key: 'now', label: 'Maintenant' },
  { key: '1h', label: 'Il y a 1 h' },
  { key: '2h', label: 'Il y a 2 h' },
  { key: 'yesterday', label: 'Hier soir' },
] as const;
type WhenKey = (typeof WHEN)[number]['key'];

function whenToIso(k: WhenKey) {
  const d = new Date();
  if (k === '1h') d.setHours(d.getHours() - 1);
  if (k === '2h') d.setHours(d.getHours() - 2);
  if (k === 'yesterday') {
    d.setDate(d.getDate() - 1);
    d.setHours(21, 0, 0, 0);
  }
  return d.toISOString();
}

const roundHalf = (n: number) => Math.round(n * 2) / 2;

/** "Noter une dégustation" — pick a cigar (if needed), then one scrollable form. */
export default function NewLog() {
  const params = useLocalSearchParams<{ itemId?: string; catalogId?: string; consumed?: string }>();
  // consumed=1: the cigar was already removed from stock ("−" → "Dégusté" in the cave), don't remove it twice.
  const consumed = params.consumed === '1';
  const items = useStore((s) => s.items);

  const initial = useMemo<Pick | null>(() => {
    const item = params.itemId ? items.find((i) => i.id === params.itemId) : undefined;
    if (item)
      return {
        itemId: item.id,
        catalogId: item.catalogId,
        name: `${item.brand} ${item.line}`,
        shade: item.wrapperShade,
        sub: `${item.vitola} · ${item.country}`,
        stock: stockOf(item),
      };
    const c = catalogById(params.catalogId);
    if (c) return { catalogId: c.id, name: `${c.brand} ${c.line}`, shade: c.wrapperShade, sub: `${c.vitola} · ${c.country}` };
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.itemId, params.catalogId]);

  const [pick, setPick] = useState<Pick | null>(initial);

  if (!pick) return <CigarPicker onPick={setPick} />;
  return <LogForm pick={pick} consumed={consumed && pick.itemId === params.itemId} onChangeCigar={initial ? undefined : () => setPick(null)} />;
}

/* ---------------- Step 1: choose a cigar ---------------- */

function CigarPicker({ onPick }: { onPick: (p: Pick) => void }) {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 400;
  const items = useStore((s) => s.items);
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();

  const inStock = useMemo(
    () =>
      items
        .filter((i) => stockOf(i) > 0)
        .filter((i) => !query || `${i.brand} ${i.line} ${i.vitola}`.toLowerCase().includes(query)),
    [items, query],
  );
  const catalog = useMemo(
    () =>
      (query ? CATALOG.filter((c) => `${c.brand} ${c.line} ${c.vitola}`.toLowerCase().includes(query)) : CATALOG).slice(
        0,
        query ? 30 : 12,
      ),
    [query],
  );

  return (
    <View style={styles.root}>
      <SheetHeader title="Quel cigare ?" />
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textFaint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={narrow ? 'Marque, modèle…' : 'Rechercher une marque, un modèle…'}
          placeholderTextColor={colors.textFaint}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {!!q && (
          <Pressable hitSlop={8} onPress={() => setQ('')} accessibilityLabel="Effacer">
            <Ionicons name="close-circle" size={18} color={colors.textFaint} />
          </Pressable>
        )}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        {!!query && (
          <PickRow
            icon="create-outline"
            title={`Utiliser « ${q.trim()} »`}
            sub="Cigare hors catalogue"
            onPress={() => onPick({ name: q.trim(), shade: 'Colorado' })}
          />
        )}
        {inStock.length > 0 && (
          <>
            <SectionHeader title={`Dans ma cave · ${inStock.length}`} />
            {inStock.map((i) => (
              <PickRow
                key={i.id}
                shade={i.wrapperShade}
                title={`${i.brand} ${i.line}`}
                sub={`${i.vitola} · ${stockOf(i)} en stock`}
                badge="Cave"
                onPress={() =>
                  onPick({
                    itemId: i.id,
                    catalogId: i.catalogId,
                    name: `${i.brand} ${i.line}`,
                    shade: i.wrapperShade,
                    sub: `${i.vitola} · ${i.country}`,
                    stock: stockOf(i),
                  })
                }
              />
            ))}
          </>
        )}
        <SectionHeader title={query ? 'Catalogue' : 'Populaires du catalogue'} />
        {catalog.length === 0 ? (
          <T variant="bodyMuted">Aucun résultat. Utilisez le nom saisi ci-dessus.</T>
        ) : (
          catalog.map((c) => (
            <PickRow
              key={c.id}
              shade={c.wrapperShade}
              title={`${c.brand} ${c.line}`}
              sub={`${c.vitola} · ${c.country}`}
              onPress={() =>
                onPick({ catalogId: c.id, name: `${c.brand} ${c.line}`, shade: c.wrapperShade, sub: `${c.vitola} · ${c.country}` })
              }
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

function PickRow({
  shade,
  icon,
  title,
  sub,
  badge,
  onPress,
}: {
  shade?: WrapperShade;
  icon?: 'create-outline';
  title: string;
  sub: string;
  badge?: string;
  onPress: () => void;
}) {
  // The "Cave" badge is redundant with the section title; drop it on small phones to give the name room.
  const narrow = useWindowDimensions().width < 400;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.7 }]}>
      {shade ? (
        <CigarThumb shade={shade} height={44} style={{ width: 58, borderRadius: 10 }} />
      ) : (
        <View style={styles.pickIcon}>
          <Ionicons name={icon ?? 'create-outline'} size={20} color={colors.gold} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.pickTitle} numberOfLines={2}>{title}</Text>
        <T variant="small" numberOfLines={2}>{sub}</T>
      </View>
      {badge && !narrow && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
    </Pressable>
  );
}

/* ---------------- Step 2: the form ---------------- */

function LogForm({ pick, consumed, onChangeCigar }: { pick: Pick; consumed?: boolean; onChangeCigar?: () => void }) {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 400;
  const addLog = useStore((s) => s.addLog);
  const updateLog = useStore((s) => s.updateLog);
  // Smart defaults: reuse the duration / pairing of the last session (most people repeat their ritual).
  const lastLog = useStore((s) => s.logs[0]);
  const saveLocation = useStore((s) => s.settings.saveLocation);

  const [locState, setLocState] = useState<CaptureState>(saveLocation ? 'loading' : 'off');
  const [place, setPlace] = useState<GeoPlace | null>(null);
  const reqId = useRef(0);

  const locate = useCallback(async () => {
    const id = ++reqId.current;
    setLocState('loading');
    const r = await locateSession();
    if (id !== reqId.current) return; // superseded or removed
    if (r.status === 'ok') {
      setPlace(r.place);
      setLocState('ok');
    } else {
      setPlace(null);
      setLocState(r.status);
    }
  }, []);

  useEffect(() => {
    if (saveLocation) locate();
    return () => {
      reqId.current++;
    };
  }, [saveLocation, locate]);

  const removePlace = () => {
    reqId.current++;
    setPlace(null);
    setLocState('removed');
  };

  const [when, setWhen] = useState<WhenKey>('now');
  const [duration, setDuration] = useState<number | undefined>(lastLog?.durationMin ?? 60);
  const [customDur, setCustomDur] = useState(
    lastLog?.durationMin && !DURATIONS.includes(lastLog.durationMin) ? String(lastLog.durationMin) : '',
  );
  const [ratings, setRatings] = useState<SubRatings>({ flavor: 0, aroma: 0, construction: 0, draw: 0, burn: 0 });
  const [overallManual, setOverallManual] = useState<number | null>(null);
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [pairing, setPairing] = useState<string | undefined>(lastLog?.pairing);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const rated = Object.values(ratings).filter((v) => v > 0);
  const suggested = rated.length ? roundHalf(rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
  const overall = overallManual ?? suggested;
  const smokedAt = useMemo(() => whenToIso(when), [when]);

  const catalogFlavors = catalogById(pick.catalogId)?.flavors ?? [];
  const flavorOptions = useMemo(
    () => [...catalogFlavors, ...FLAVORS.filter((f) => !catalogFlavors.includes(f))],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pick.catalogId],
  );

  const toggleFlavor = (f: Flavor) => setFlavors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

  const save = () => {
    if (saving) return;
    setSaving(true);
    const id = addLog({
      // Already decremented → create unlinked (no stock change), then link it.
      itemId: consumed ? undefined : pick.itemId,
      catalogId: pick.catalogId,
      cigarName: pick.name,
      smokedAt,
      durationMin: duration,
      ratings,
      overall: overall || 0,
      flavors,
      pairing,
      notes: notes.trim() || undefined,
      location: locState === 'ok' && place ? place : undefined,
    });
    if (consumed && pick.itemId) updateLog(id, { itemId: pick.itemId });
    reqId.current++;
    const params: { id: string; saved: string; left?: string } = { id, saved: '1' };
    if (pick.itemId && pick.stock != null) params.left = String(Math.max(0, consumed ? pick.stock : pick.stock - 1));
    router.replace({ pathname: '/log/[id]', params });
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title="Dégustation" onSave={save} saving={saving} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        {/* Cigar header */}
        <Card style={styles.cigarCard}>
          <CigarThumb shade={pick.shade} height={60} style={{ width: narrow ? 60 : 84, borderRadius: 12 }} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T variant="h3" numberOfLines={3}>{pick.name}</T>
            {pick.sub && <T variant="small">{pick.sub}</T>}
            {pick.itemId && pick.stock != null && (
              <Text style={styles.stockNote}>
                {consumed
                  ? `Déjà retiré de votre cave · il en reste ${pick.stock}`
                  : pick.stock > 0
                    ? `1 sera retiré de votre cave (${pick.stock} → ${pick.stock - 1})`
                    : 'Plus en stock'}
              </Text>
            )}
          </View>
          {onChangeCigar && (
            <Pressable hitSlop={8} onPress={onChangeCigar} accessibilityRole="button">
              <Text style={styles.link}>Changer</Text>
            </Pressable>
          )}
        </Card>

        <View style={{ marginTop: spacing.md }}>
          <LocationCapture state={locState} place={place} onRefresh={locate} onRemove={removePlace} />
        </View>

        <SectionHeader title="Quand" />
        <View style={styles.wrap}>
          {WHEN.map((w) => (
            <Chip key={w.key} label={w.label} selected={when === w.key} onPress={() => setWhen(w.key)} />
          ))}
        </View>
        <T variant="small" style={{ marginTop: spacing.sm }}>
          {shortDate(smokedAt)} à {timeLabel(smokedAt)}
        </T>

        <SectionHeader title={`Durée · ${durationLabel(duration)}`} />
        <View style={styles.wrap}>
          {DURATIONS.map((d) => (
            <Chip
              key={d}
              label={durationLabel(d)}
              selected={duration === d && !customDur}
              onPress={() => {
                setCustomDur('');
                setDuration(d);
              }}
            />
          ))}
          <View style={[styles.customDur, !!customDur && { borderColor: colors.gold }]}>
            <TextInput
              value={customDur}
              onChangeText={(t) => {
                const v = t.replace(/[^0-9]/g, '').slice(0, 3);
                setCustomDur(v);
                setDuration(v ? Number(v) : undefined);
              }}
              placeholder="Autre"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
              style={styles.customInput}
              accessibilityLabel="Durée personnalisée en minutes"
            />
            <Text style={styles.small}>min</Text>
          </View>
        </View>

        <SectionHeader title="Évaluation" />
        <Card>
          {SUB_RATINGS.map((r, i) => (
            <View key={r.key} style={[styles.ratingRow, i < SUB_RATINGS.length - 1 && styles.rowBorder]}>
              <Text style={styles.ratingLabel}>{r.label}</Text>
              <Stars
                value={ratings[r.key]}
                size={22}
                onChange={(v) => setRatings((cur) => ({ ...cur, [r.key]: cur[r.key] === v ? 0 : v }))}
              />
            </View>
          ))}
        </Card>

        <Card style={styles.overallCard}>
          <View style={{ flex: 1, minWidth: 140 }}>
            <T variant="caption" style={{ color: colors.goldDeep }}>Note globale</T>
            <Text style={styles.overallValue}>{overall ? overall.toFixed(1).replace('.', ',') : '—'}</Text>
            <T variant="small">
              {overallManual != null ? 'Choisie par vous' : rated.length ? 'Moyenne suggérée' : 'Notez les critères ci-dessus'}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: spacing.sm }}>
            <Stars value={overall} size={28} onChange={(v) => setOverallManual(v)} />
            {overallManual != null && (
              <Pressable hitSlop={8} onPress={() => setOverallManual(null)}>
                <Text style={styles.link}>Utiliser la moyenne</Text>
              </Pressable>
            )}
          </View>
        </Card>

        <SectionHeader title={`Saveurs perçues${flavors.length ? ` · ${flavors.length}` : ''}`} />
        <View style={styles.wrap}>
          {flavorOptions.map((f) => (
            <Chip key={f} label={f} selected={flavors.includes(f)} onPress={() => toggleFlavor(f)} />
          ))}
        </View>

        <SectionHeader title="Accord" />
        <View style={styles.wrap}>
          {PAIRINGS.map((p) => (
            <Chip key={p} label={p} selected={pairing === p} onPress={() => setPairing(pairing === p ? undefined : p)} />
          ))}
        </View>

        <SectionHeader title="Notes" />
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Évolution des tiers, moment, compagnie…"
          placeholderTextColor={colors.textFaint}
          multiline
          style={styles.notes}
          textAlignVertical="top"
        />

        {locState === 'loading' && (
          <View style={{ marginTop: spacing.lg }}>
            <Banner icon="information-circle" text="Vous pouvez enregistrer sans attendre : la localisation est facultative." />
          </View>
        )}

        <Button
          label="Enregistrer la dégustation"
          icon="checkmark"
          size="lg"
          loading={saving}
          onPress={save}
          style={{ marginTop: spacing.xxl }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------------- iOS-style sheet header ---------------- */

function SheetHeader({ title, onSave, saving }: { title: string; onSave?: () => void; saving?: boolean }) {
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'ios' ? spacing.md : insets.top + spacing.sm;
  // Small phones: slightly smaller labels so the centered title is never cut to a few letters.
  const narrow = useWindowDimensions().width < 380;
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <View style={styles.grabber} />
      <View style={[styles.headerRow, narrow && { gap: spacing.sm }]}>
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Annuler"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/journal'))}
          style={styles.headerSide}>
          <Text style={[styles.headerCancel, narrow && { fontSize: 15 }]} numberOfLines={1}>Annuler</Text>
        </Pressable>
        <Text style={[styles.headerTitle, narrow && { fontSize: 17 }]} numberOfLines={1}>{title}</Text>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
          {onSave && (
            <Pressable hitSlop={10} accessibilityRole="button" disabled={saving} onPress={() => { tap(); onSave(); }}>
              <Text style={[styles.headerSave, narrow && { fontSize: 15 }]} numberOfLines={1}>Enregistrer</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: {
    backgroundColor: colors.bgElevated,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3, borderCurve: 'continuous',
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
    display: Platform.OS === 'ios' ? 'flex' : 'none',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg },
  // Sides keep their natural width and grow equally; only the title may shrink (ellipsis as last resort).
  headerSide: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto' },
  headerTitle: { flexShrink: 1, minWidth: 0, textAlign: 'center', fontFamily: fonts.displaySemi, fontSize: 18, color: colors.text },
  headerCancel: { fontFamily: fonts.medium, fontSize: 16, color: colors.textMuted },
  headerSave: { fontFamily: fonts.bold, fontSize: 16, color: colors.gold },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    height: 46,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    maxWidth: 680,
    alignSelf: Platform.OS === 'web' ? 'center' : 'auto',
    width: Platform.OS === 'web' ? '90%' : undefined,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text, height: '100%' },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    minHeight: 60,
  },
  pickIcon: {
    width: 58,
    height: 44,
    borderRadius: 10, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.goldSoft },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.gold },
  cigarCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stockNote: { fontFamily: fonts.medium, fontSize: 12, color: colors.gold, marginTop: 2 },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  customDur: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  customInput: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, width: 44, padding: 0 },
  small: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  ratingLabel: { flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  // Wraps the stars under the value on small phones instead of squeezing the text into a narrow column.
  overallCard: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, columnGap: spacing.md, alignItems: 'center', marginTop: spacing.md, backgroundColor: '#1F1A13', borderColor: colors.goldDeep },
  overallValue: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, color: colors.gold },
  notes: {
    minHeight: 110,
    padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
});
