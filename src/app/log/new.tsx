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
import { DURATIONS, SUB_RATINGS, durationLabel, pairingOptions, recentPlaces } from '@/components/journal/meta';
import { WhenPicker, presetIso } from '@/components/journal/when-picker';
import { Banner, Button, Card, Chip, CigarThumb, SectionHeader, Stars, T, tap } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { CATALOG, catalogById } from '@/data/catalog';
import { typicalMinutes } from '@/data/recommend';
import { relativeDays } from '@/lib/format';
import { locateSession } from '@/lib/location';
import { fold } from '@/lib/text';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import {
  FLAVORS,
  WRAPPER_SHADES,
  type CatalogCigar,
  type CollectionItem,
  type Flavor,
  type GeoPlace,
  type SmokeLog,
  type SubRatings,
  type WrapperShade,
} from '@/types';

type Pick = {
  itemId?: string;
  catalogId?: string;
  name: string;
  shade: WrapperShade;
  sub?: string;
  stock?: number;
  vitola?: string;
  /** Flavors of the cigar's sheet (catalog or scan), offered first and as one "Arômes de la fiche" chip. */
  flavors?: Flavor[];
};

/** Values carried over from the previous screen ("Ce soir", "Refumer"). pairing null = explicitly none. */
type Prefill = { duration?: number; pairing?: string | null };

type Params = {
  itemId?: string;
  catalogId?: string;
  consumed?: string;
  moveId?: string;
  /** Re-smoke: id of a past log (same cigar, pairing and duration). */
  again?: string;
  duration?: string;
  pairing?: string;
  /** Off-catalog cigar (scan result): name, wrapper shade, vitola, comma-separated flavors. */
  name?: string;
  shade?: string;
  vitola?: string;
  flavors?: string;
  /** Focus the search field of the picker. */
  focus?: string;
};

const roundHalf = (n: number) => Math.round(n * 2) / 2;
const nearestDuration = (min: number) => DURATIONS.reduce((a, b) => (Math.abs(b - min) < Math.abs(a - min) ? b : a));
const asFlavors = (list: string[] = []) => list.filter((f): f is Flavor => (FLAVORS as string[]).includes(f));

const itemPick = (i: CollectionItem): Pick => ({
  itemId: i.id,
  catalogId: i.catalogId,
  name: `${i.brand} ${i.line}`,
  shade: i.wrapperShade,
  sub: `${i.vitola} · ${i.country}`,
  stock: stockOf(i),
  vitola: i.vitola,
});

/** A catalog cigar the user owns resolves to its cave item, so logging it takes one out of stock. */
const catalogPick = (c: CatalogCigar, items: CollectionItem[]): Pick => {
  const owned = items.find((i) => i.catalogId === c.id && stockOf(i) > 0);
  return owned
    ? itemPick(owned)
    : { catalogId: c.id, name: `${c.brand} ${c.line}`, shade: c.wrapperShade, sub: `${c.vitola} · ${c.country}`, vitola: c.vitola };
};

function logPick(l: SmokeLog, items: CollectionItem[]): Pick {
  const item = items.find((i) => i.id === l.itemId && stockOf(i) > 0);
  if (item) return itemPick(item);
  const c = catalogById(l.catalogId);
  if (c) return catalogPick(c, items);
  return { name: l.cigarName, shade: 'Colorado' };
}

/** "Noter une dégustation": pick a cigar (if needed), then one scrollable form. */
export default function NewLog() {
  const params = useLocalSearchParams<Params>();
  // consumed=1: the cigar was already removed from stock ("−" → "Dégusté" in the cave), don't remove it twice.
  const consumed = params.consumed === '1';
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);

  const { initial, prefill } = useMemo(() => {
    const prefill: Prefill = {};
    if (params.duration && Number(params.duration) > 0) prefill.duration = Number(params.duration);
    if (params.pairing) prefill.pairing = params.pairing === 'none' ? null : params.pairing;

    const item = params.itemId ? items.find((i) => i.id === params.itemId) : undefined;
    if (item) return { initial: itemPick(item), prefill };

    const again = params.again ? logs.find((l) => l.id === params.again) : undefined;
    if (again) {
      prefill.duration ??= again.durationMin;
      if (prefill.pairing === undefined) prefill.pairing = again.pairing ?? null;
      return { initial: logPick(again, items), prefill };
    }

    const c = catalogById(params.catalogId);
    if (c) return { initial: catalogPick(c, items), prefill };

    const name = params.name?.trim();
    if (name) {
      const shade = (WRAPPER_SHADES as string[]).includes(params.shade ?? '') ? (params.shade as WrapperShade) : 'Colorado';
      const vitola = params.vitola && params.vitola !== 'Autre' ? params.vitola : undefined;
      const flavors = asFlavors(params.flavors?.split(','));
      const scanned: Pick = { name, shade, vitola, sub: vitola, flavors: flavors.length ? flavors : undefined };
      return { initial: scanned, prefill };
    }
    return { initial: null, prefill };
    // Resolved once from the route: later stock changes must not swap the cigar under the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.itemId, params.catalogId, params.again, params.name]);

  const [pick, setPick] = useState<Pick | null>(initial);

  if (!pick) return <CigarPicker onPick={setPick} autoFocus={params.focus === '1'} />;
  const locked = consumed && pick.itemId === params.itemId;
  return (
    <LogForm
      // A new cigar = a fresh form (defaults depend on the cigar).
      key={pick.itemId ?? pick.catalogId ?? pick.name}
      pick={pick}
      prefill={pick === initial ? prefill : {}}
      consumed={locked}
      moveId={params.moveId}
      onChangeCigar={locked ? undefined : () => setPick(null)}
    />
  );
}

/* ---------------- Step 1: choose a cigar ---------------- */

function CigarPicker({ onPick, autoFocus }: { onPick: (p: Pick) => void; autoFocus?: boolean }) {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 400;
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);
  const [q, setQ] = useState('');
  const query = fold(q.trim());

  // Last 3 distinct cigars smoked: most people repeat the same references.
  const recents = useMemo(() => {
    const seen = new Set<string>();
    const out: { pick: Pick; at: string }[] = [];
    for (const l of [...logs].sort((a, b) => b.smokedAt.localeCompare(a.smokedAt))) {
      const k = l.catalogId ?? l.itemId ?? fold(l.cigarName);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ pick: logPick(l, items), at: l.smokedAt });
      if (out.length === 3) break;
    }
    return out;
  }, [logs, items]);

  const inStock = useMemo(
    () => items.filter((i) => stockOf(i) > 0 && (!query || fold(`${i.brand} ${i.line} ${i.vitola}`).includes(query))),
    [items, query],
  );
  const catalog = useMemo(() => {
    // A cigar already listed in the cave (or in the recents) is not repeated in the catalog.
    const listed = new Set([...inStock.map((i) => i.catalogId), ...(query ? [] : recents.map((r) => r.pick.catalogId))]);
    return CATALOG.filter((c) => !listed.has(c.id) && (!query || fold(`${c.brand} ${c.line} ${c.vitola}`).includes(query))).slice(
      0,
      query ? 30 : 12,
    );
  }, [inStock, recents, query]);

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
          autoFocus={autoFocus}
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
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        <Stagger key={query ? 'q' : 'all'}>
        {!!query && (
          <PickRow
            icon="create-outline"
            title={`Utiliser « ${q.trim()} »`}
            sub="Cigare hors catalogue"
            onPress={() => onPick({ name: q.trim(), shade: 'Colorado' })}
          />
        )}
        {!query && recents.length > 0 && (
          <>
            <SectionHeader title="Récents" />
            {recents.map(({ pick, at }) => (
              <PickRow
                key={pick.itemId ?? pick.catalogId ?? pick.name}
                shade={pick.shade}
                title={pick.name}
                sub={[`Fumé ${relativeDays(at)}`, pick.stock != null ? `${pick.stock} en stock` : undefined].filter(Boolean).join(' · ')}
                onPress={() => onPick(pick)}
              />
            ))}
          </>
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
                onPress={() => onPick(itemPick(i))}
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
              onPress={() => onPick(catalogPick(c, items))}
            />
          ))
        )}
        </Stagger>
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

function LogForm({
  pick,
  prefill,
  consumed,
  moveId,
  onChangeCigar,
}: {
  pick: Pick;
  prefill: Prefill;
  consumed?: boolean;
  moveId?: string;
  onChangeCigar?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 400;
  const addLog = useStore((s) => s.addLog);
  const updateLog = useStore((s) => s.updateLog);
  const linkMoveLog = useStore((s) => s.linkMoveLog);
  const logs = useStore((s) => s.logs);
  const lastLog = logs[0];
  const saveLocation = useStore((s) => s.settings.saveLocation);
  const usualPlaces = useMemo(() => recentPlaces(logs), [logs]);

  const [locState, setLocState] = useState<CaptureState>(saveLocation ? 'loading' : 'off');
  const [place, setPlace] = useState<GeoPlace | null>(null);
  const reqId = useRef(0);

  const locate = useCallback(async (ask: boolean = true) => {
    const id = ++reqId.current;
    setLocState('loading');
    const r = await locateSession({ ask });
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
    if (saveLocation) locate(false); // silent: asks only once the user taps « Activer »
    return () => {
      reqId.current++;
    };
  }, [saveLocation, locate]);

  const removePlace = () => {
    reqId.current++;
    setPlace(null);
    setLocState('removed');
  };
  const choosePlace = (p: GeoPlace) => {
    reqId.current++;
    setPlace(p);
    setLocState('ok');
  };

  // Smart defaults, most specific first: the previous screen's answer, the cigar's own size, the last session.
  const [initialDuration] = useState(() => {
    if (prefill.duration) return prefill.duration;
    const typical = typicalMinutes(pick.catalogId, pick.vitola);
    return typical ? nearestDuration(typical) : lastLog?.durationMin ?? 60;
  });

  const [smokedAt, setSmokedAt] = useState(() => presetIso('now'));
  const [duration, setDuration] = useState<number | undefined>(initialDuration);
  const [customDur, setCustomDur] = useState(DURATIONS.includes(initialDuration) ? '' : String(initialDuration));
  const [ratings, setRatings] = useState<SubRatings>({ flavor: 0, aroma: 0, construction: 0, draw: 0, burn: 0 });
  const [overallManual, setOverallManual] = useState<number | null>(null);
  const [detailed, setDetailed] = useState(false);
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [pairing, setPairing] = useState<string | undefined>(
    prefill.pairing !== undefined ? prefill.pairing ?? undefined : lastLog?.pairing,
  );
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const rated = Object.values(ratings).filter((v) => v > 0);
  const suggested = rated.length ? roundHalf(rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
  const overall = overallManual ?? suggested;

  const sheetFlavors = useMemo(() => pick.flavors ?? catalogById(pick.catalogId)?.flavors ?? [], [pick]);
  const flavorOptions = useMemo(() => [...sheetFlavors, ...FLAVORS.filter((f) => !sheetFlavors.includes(f))], [sheetFlavors]);
  const sheetApplied = sheetFlavors.length > 0 && sheetFlavors.every((f) => flavors.includes(f));

  const toggleFlavor = (f: Flavor) => setFlavors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  const toggleSheet = () =>
    setFlavors((cur) => (sheetApplied ? cur.filter((f) => !sheetFlavors.includes(f)) : [...new Set([...cur, ...sheetFlavors])]));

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
    // Opened from the stock-exit sheet ("Noter en détail ensuite"): link the journal entry to the move (undo removes both).
    if (consumed && moveId) linkMoveLog(moveId, id);
    reqId.current++;
    const params: { id: string; saved: string; left?: string } = { id, saved: '1' };
    if (pick.itemId && pick.stock != null) params.left = String(Math.max(0, consumed ? pick.stock : pick.stock - 1));
    router.replace({ pathname: '/log/[id]', params });
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <SheetHeader title="Dégustation" onSave={save} saving={saving} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        <Stagger dir={1}>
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


        {/* One tap is enough: the overall rating comes first, the detailed criteria are optional. */}
        <SectionHeader title="Note" />
        <Card style={styles.overallCard}>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Text style={styles.overallValue}>{overall ? overall.toFixed(1).replace('.', ',') : '—'}</Text>
            <T variant="small">
              {overallManual != null ? 'Choisie par vous' : rated.length ? 'Moyenne des critères' : 'Touchez une étoile'}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: spacing.sm }}>
            <Stars value={overall} size={narrow ? 30 : 36} onChange={(v) => setOverallManual(v)} />
            {overallManual != null && rated.length > 0 && (
              <Pressable hitSlop={8} onPress={() => setOverallManual(null)}>
                <Text style={styles.link}>Utiliser la moyenne</Text>
              </Pressable>
            )}
          </View>
        </Card>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: detailed }}
          onPress={() => {
            tap();
            setDetailed((d) => !d);
          }}
          style={({ pressed }) => [styles.detailToggle, pressed && { opacity: 0.7 }]}>
          <Ionicons name="options-outline" size={18} color={colors.gold} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.detailTitle}>Détailler</Text>
            <T variant="small" numberOfLines={2}>
              {rated.length
                ? `${rated.length} critère${rated.length > 1 ? 's' : ''} noté${rated.length > 1 ? 's' : ''} sur 5`
                : 'Saveur, arôme, construction, tirage, combustion'}
            </T>
          </View>
          <Ionicons name={detailed ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>
        {detailed && (
          <Card style={{ marginTop: spacing.sm }}>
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
        )}

        <View style={{ marginTop: spacing.xl }}>
          <LocationCapture
            state={locState}
            place={place}
            onRefresh={() => locate(true)}
            onRemove={removePlace}
            recent={usualPlaces}
            onPick={choosePlace}
          />
        </View>

        <SectionHeader title="Quand" />
        <WhenPicker value={smokedAt} onChange={setSmokedAt} />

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

        <SectionHeader title={`Saveurs perçues${flavors.length ? ` · ${flavors.length}` : ''}`} />
        <View style={styles.wrap}>
          {sheetFlavors.length > 0 && (
            <Chip label="Arômes de la fiche" icon="sparkles" selected={sheetApplied} onPress={toggleSheet} />
          )}
          {flavorOptions.map((f) => (
            <Chip key={f} label={f} selected={flavors.includes(f)} onPress={() => toggleFlavor(f)} />
          ))}
        </View>

        <SectionHeader title="Accord" />
        <View style={styles.wrap}>
          {pairingOptions(pairing).map((p) => (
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
        </Stagger>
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
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text, height: '100%' },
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
  pickTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.goldSoft },
  badgeText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.gold },
  cigarCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stockNote: { fontFamily: fonts.medium, fontSize: 11, color: colors.gold, marginTop: 2 },
  link: { fontFamily: fonts.semibold, fontSize: 12, color: colors.gold },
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
  customInput: { fontFamily: fonts.medium, fontSize: 12, color: colors.text, width: 44, padding: 0 },
  small: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  ratingLabel: { flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  // Wraps the stars under the value on small phones instead of squeezing the text into a narrow column.
  overallCard: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, columnGap: spacing.md, alignItems: 'center', backgroundColor: '#1F1A13', borderColor: colors.goldDeep },
  detailToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  detailTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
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
    fontSize: 14,
    lineHeight: 22,
  },
});
