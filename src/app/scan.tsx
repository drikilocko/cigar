import { Ionicons } from '@expo/vector-icons';
import { openCigar } from '@/components/discover';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Banner, Button, Card, Chip, CigarThumb, Glass, Screen, T, TopBar, tap } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { search } from '@/data/browse';
import { catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { money, sizeLabel } from '@/lib/format';
import { prepareImage, scanCigar, type ScanError, type ScanResult } from '@/lib/scan';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CatalogCigar } from '@/types';

/**
 * The in-app AI scan (photo → Claude → fiche) is parked for now: the Scan tab hands off to
 * Google Lens instead. Flip this to `true` to bring the AI scanner back — its code is intact below.
 */
const AI_SCAN_ENABLED = false;

export default function ScanScreen() {
  return AI_SCAN_ENABLED ? <AiScanScreen /> : <GoogleScanScreen />;
}

/* ---------------------------------------------------------------- Google hand-off */

const LENS_WEB = 'https://lens.google.com/';
/** Google app deep link that opens Lens' camera (Android + iOS Google app). */
const LENS_APP = 'googleapp://lens';
/** Android Chrome: open Lens in the Google app, or lens.google.com when the app is missing. */
const LENS_ANDROID_INTENT = `intent://lens/#Intent;scheme=googleapp;package=com.google.android.googlequicksearchbox;S.browser_fallback_url=${encodeURIComponent(LENS_WEB)};end`;

const googleSearchUrl = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`${q.trim()} cigare`)}`;

function webDevice(): 'android' | 'ios' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  // iPadOS reports itself as a Mac: tell it apart by touch.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1)) return 'ios';
  return 'desktop';
}

/** New tab (kept out of reach of the opened page); same tab if a pop-up blocker refuses. */
function openWebTab(url: string) {
  const w = window.open(url, '_blank');
  if (w) {
    try {
      w.opener = null;
    } catch {}
    return;
  }
  window.location.assign(url);
}

async function openNative(primary: string, fallback?: string) {
  try {
    await Linking.openURL(primary);
  } catch {
    if (fallback) await Linking.openURL(fallback).catch(() => {});
  }
}

function openGoogleLens() {
  if (Platform.OS === 'web') {
    const d = webDevice();
    if (d === 'android') window.location.href = LENS_ANDROID_INTENT; // falls back to lens.google.com by itself
    else openWebTab(LENS_WEB); // iOS Safari shows an error alert on unknown schemes: stay on https
    return;
  }
  void openNative(LENS_APP, LENS_WEB);
}

function openGoogleSearch(q: string) {
  const url = googleSearchUrl(q);
  if (Platform.OS === 'web') openWebTab(url);
  else void openNative(url);
}

function GoogleScanScreen() {
  const [q, setQ] = useState('');
  const narrow = useWindowDimensions().width < 360;
  const query = q.trim();
  const results = useMemo(() => (query.length >= 2 ? search(query, {}, 'rating').slice(0, 5) : []), [query]);

  const google = () => {
    if (!query) return;
    tap();
    openGoogleSearch(query);
  };

  return (
    <Screen header={<TopBar title="Scanner un cigare" />}>
      <View style={[g.col, g.hero]}>
        <Glass radius={radius.xl} />
        <Stagger style={g.heroInner}>
          <View style={g.lensMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
              <View key={c} style={[g.bracket, g[c]]} />
            ))}
            <Ionicons name="camera" size={34} color={colors.gold} />
          </View>
          <T variant="h2" style={g.center}>Identifier une bague</T>
          <T variant="bodyMuted" style={g.center}>
            Google Lens reconnaît le cigare en une photo. Revenez ensuite l’ajouter ici.
          </T>
          <Button label={narrow ? 'Ouvrir Google Lens' : 'Scanner avec Google Lens'} icon="logo-google" size="lg" onPress={openGoogleLens} style={g.full} />
        </Stagger>
      </View>

      <View style={[g.col, g.orRow]}>
        <View style={g.rule} />
        <T variant="caption">ou par nom</T>
        <View style={g.rule} />
      </View>

      <View style={[g.col, { gap: spacing.sm }]}>
        <View style={g.field}>
          <Glass radius={radius.pill} />
          <View style={g.fieldInner}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={q}
              onChangeText={setQ}
              onSubmitEditing={google}
              placeholder="Nom lu sur la bague…"
              placeholderTextColor={colors.textFaint}
              selectionColor={colors.gold}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="words"
              accessibilityLabel="Nom du cigare"
              style={g.input}
            />
            {q.length > 0 && (
              <Pressable hitSlop={10} onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Effacer">
                <Ionicons name="close-circle" size={18} color={colors.textFaint} />
              </Pressable>
            )}
          </View>
        </View>
        {query.length > 0 && (
          <Button label="Chercher sur Google" icon="open-outline" variant="secondary" onPress={google} />
        )}
      </View>

      {results.length > 0 ? (
        <View style={[g.col, { gap: spacing.sm, marginTop: spacing.lg }]}>
          <T variant="caption">Dans le catalogue</T>
          <Stagger style={{ gap: spacing.sm }}>
            {results.map((c) => (
              <MatchRow key={c.id} c={c} />
            ))}
          </Stagger>
        </View>
      ) : query.length >= 2 ? (
        <T variant="small" style={[g.col, g.hint]}>Pas dans le catalogue : Google vous le trouvera.</T>
      ) : (
        <T variant="small" style={[g.col, g.hint]}>Les cigares du catalogue s’affichent ici, à ajouter en un geste.</T>
      )}
    </Screen>
  );
}

function MatchRow({ c }: { c: CatalogCigar }) {
  const items = useStore((s) => s.items);
  const mine = items.filter((i) => i.catalogId === c.id);
  const owned = mine.find((i) => stockOf(i) > 0) ?? mine[0];
  const count = mine.reduce((n, i) => n + stockOf(i), 0);
  const name = `${c.brand} ${c.line}`;
  const photo = cigarImage(c.id)?.src;
  const add = () => {
    tap();
    router.push({ pathname: '/item/new', params: owned ? { catalogId: c.id, restock: owned.id } : { catalogId: c.id } });
  };
  return (
    <View style={g.row}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${name}, voir la fiche`}
        onPress={() => {
          tap();
          openCigar(c.id);
        }}
        style={({ pressed }) => [g.rowMain, pressed && { opacity: 0.7 }]}>
        {photo ? (
          <Image source={photo} style={[g.thumb, { height: 48 }]} contentFit="cover" transition={150} />
        ) : (
          <CigarThumb shade={c.wrapperShade} height={48} style={g.thumb} />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="label" numberOfLines={2}>{name}</T>
          <T variant="small" numberOfLines={1}>
            {c.vitola} · {c.country}
            {count > 0 ? ` · ${count} en cave` : ''}
          </T>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={owned ? `Ajouter au stock : ${name}` : `Ajouter à ma cave : ${name}`}
        hitSlop={6}
        onPress={add}
        style={({ pressed }) => [g.add, pressed && { transform: [{ scale: 0.92 }] }]}>
        <Ionicons name="add" size={22} color={colors.onGold} />
      </Pressable>
    </View>
  );
}

const g = StyleSheet.create({
  hero: { marginTop: spacing.md, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' },
  col: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  hint: { textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.md },
  heroInner: { gap: spacing.md, padding: spacing.lg, paddingTop: spacing.xxl },
  lensMark: { alignSelf: 'center', width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  bracket: { position: 'absolute', width: 24, height: 24, borderColor: colors.gold },
  tl: { top: 0, left: 0, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 12 },
  tr: { top: 0, right: 0, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 12 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 12 },
  br: { bottom: 0, right: 0, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 12 },
  center: { textAlign: 'center' },
  full: { marginTop: spacing.sm },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  field: { height: 50, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden' },
  fieldInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  input: { flex: 1, minWidth: 0, height: '100%', fontFamily: fonts.body, fontSize: 16, color: colors.text, outlineStyle: 'none' } as object,
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 56, borderRadius: radius.sm, borderCurve: 'continuous', overflow: 'hidden' },
  add: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
  },
});

/* ---------------------------------------------------------------- AI scan (parked) */

type Phase = 'idle' | 'scanning' | 'result' | 'error';
type Source = 'camera' | 'library';

/** Messages for the user; `dev` (setup hints) stays folded under "Détails techniques". */
const ERRORS: Record<ScanError, { title: string; body: string; dev?: string }> = {
  no_key: {
    title: 'Scan indisponible',
    body: "Le scan IA n'est pas encore activé sur cet appareil. Vous pouvez noter ou ajouter le cigare sans scan.",
    dev: 'Le serveur de scan n’a pas de clé API : ajoutez ANTHROPIC_API_KEY dans vitola/.env puis relancez « npm run pc ».',
  },
  offline: {
    title: 'Scan injoignable',
    body: 'Le service de scan ne répond pas. Vérifiez votre connexion puis réessayez.',
    dev: 'Le scan passe par le serveur Sea Cave : lancez « npm run pc » sur le PC (même Wi-Fi que le téléphone).',
  },
  refused: { title: 'Photo non analysable', body: 'Essayez une autre photo du cigare ou de sa bague.' },
  rate_limited: { title: 'Trop de scans à la suite', body: 'Patientez quelques secondes puis réessayez.' },
  too_large: { title: 'Photo trop lourde', body: 'Essayez une photo plus petite.' },
  failed: { title: "L'analyse a échoué", body: 'Réessayez dans un instant.' },
};

/**
 * AI scan: photo of the band → Claude identifies the cigar → full sheet with
 * one-tap "Ajouter à ma cave" / "Noter une dégustation".
 */
function AiScanScreen() {
  const currency = useStore((s) => s.settings.currency);
  const [phase, setPhase] = useState<Phase>('idle');
  const [photo, setPhoto] = useState<string>();
  const [result, setResult] = useState<ScanResult>();
  const [error, setError] = useState<ScanError>();
  const [source, setSource] = useState<Source>('camera');
  const [devOpen, setDevOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const run = async (source: Source) => {
    tap();
    setSource(source); // "Réessayer" reuses it
    if (Platform.OS !== 'web') {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError('failed');
        setPhase('error');
        return;
      }
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    const picked = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (picked.canceled || !picked.assets?.length) return;

    const uri = picked.assets[0].uri;
    setPhoto(uri);
    setResult(undefined);
    setError(undefined);
    setPhase('scanning');

    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const img = await prepareImage(uri);
      const r = await scanCigar(img.base64, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setResult(r.result);
        setPhase('result');
      } else {
        setError(r.error);
        setPhase('error');
      }
    } catch {
      if (ctrl.signal.aborted) return;
      setError('failed');
      setPhase('error');
    }
  };

  const reset = () => {
    abort.current?.abort();
    setPhase('idle');
    setPhoto(undefined);
    setResult(undefined);
    setError(undefined);
  };

  return (
    <Screen header={<TopBar title="Scanner un cigare" />}>
      <Viewfinder photo={photo} scanning={phase === 'scanning'} />

      {phase === 'idle' && (
        <View style={{ gap: spacing.md }}>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            Cadrez la bague, bien éclairée.
          </T>
          <Button label="Prendre une photo" icon="camera" size="lg" onPress={() => run('camera')} />
          <Button label="Importer une photo" icon="images" variant="secondary" onPress={() => run('library')} />
        </View>
      )}

      {phase === 'scanning' && (
        <View style={{ alignItems: 'center', gap: spacing.xs }}>
          <T variant="h3">Analyse en cours…</T>
          <Button label="Annuler" variant="ghost" onPress={reset} />
        </View>
      )}

      {phase === 'error' && error && (
        <View style={{ gap: spacing.md }}>
          <Banner icon="alert-circle" tone="warning" text={`${ERRORS[error].title} — ${ERRORS[error].body}`} />
          <Button label="Réessayer" icon={source === 'camera' ? 'camera' : 'images'} onPress={() => run(source)} />
          <Button
            label="Noter sans scan"
            icon="flame"
            variant="secondary"
            onPress={() => router.replace({ pathname: '/log/new', params: { focus: '1' } })}
          />
          <Button label="Depuis le catalogue" icon="search" variant="ghost" onPress={() => router.replace('/item/new')} />
          {ERRORS[error].dev && (
            <View style={{ gap: spacing.xs }}>
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setDevOpen((o) => !o)} style={styles.devToggle}>
                <Text style={styles.devToggleText}>Détails techniques</Text>
                <Ionicons name={devOpen ? 'chevron-up' : 'chevron-down'} size={14} color={colors.textFaint} />
              </Pressable>
              {devOpen && <T variant="small" style={{ textAlign: 'center' }}>{ERRORS[error].dev}</T>}
            </View>
          )}
        </View>
      )}

      {phase === 'result' && result && <ResultSheet r={result} currency={currency} onRetry={reset} />}
    </Screen>
  );
}

/* ---------------------------------------------------------------- viewfinder */

function Viewfinder({ photo, scanning }: { photo?: string; scanning: boolean }) {
  const line = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!scanning) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(line, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(line, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, line]);

  return (
    <View style={styles.finder} accessibilityLabel="Zone de scan">
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={styles.finderEmpty}>
          <Ionicons name="scan" size={44} color={colors.gold} />
          <T variant="small">Bague du cigare ici</T>
        </View>
      )}
      {scanning && (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(14,13,12,0.35)' }]} />
          <Animated.View
            style={[
              styles.scanLine,
              { transform: [{ translateY: line.interpolate({ inputRange: [0, 1], outputRange: [8, 232] }) }] },
            ]}
          />
        </>
      )}
      {/* Gold corner brackets */}
      {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
        <View key={c} style={[styles.corner, styles[c]]} />
      ))}
    </View>
  );
}

/* ---------------------------------------------------------------- result */

function ResultSheet({ r, currency, onRetry }: { r: ScanResult; currency: Parameters<typeof money>[1]; onRetry: () => void }) {
  const cat = r.catalogId ? catalogById(r.catalogId) : undefined;
  const items = useStore((s) => s.items);
  // Already in the cave: add a lot to that card instead of creating a duplicate, and log from its stock.
  const mine = cat ? items.filter((i) => i.catalogId === cat.id) : [];
  const owned = mine.find((i) => stockOf(i) > 0) ?? mine[0];
  const ownedCount = mine.reduce((n, i) => n + stockOf(i), 0);
  const name = [r.brand, r.line].filter(Boolean).join(' ') || 'Cigare inconnu';
  const low = !r.identified || r.confidence < 50;

  const addHref: Href = owned && cat
    ? { pathname: '/item/new', params: { catalogId: cat.id, restock: owned.id } }
    : cat
    ? { pathname: '/item/new', params: { catalogId: cat.id } }
    : {
        pathname: '/item/new',
        params: {
          brand: r.brand,
          line: r.line,
          vitola: r.vitola === 'Autre' ? 'Robusto' : r.vitola,
          country: r.country,
          shade: r.wrapperShade,
          strength: r.strength,
          price: r.priceEstimate ? String(Math.round(r.priceEstimate)) : '',
        },
      };

  const logHref: Href = cat
    ? { pathname: '/log/new', params: owned && stockOf(owned) > 0 ? { itemId: owned.id } : { catalogId: cat.id } }
    : {
        pathname: '/log/new',
        params: { name, shade: r.wrapperShade, vitola: r.vitola, flavors: r.flavors.join(',') },
      };

  const specs: [string, string][] = [
    ['Format', r.vitola],
    ['Dimensions', r.lengthIn > 0 && r.ringGauge > 0 ? sizeLabel(r.lengthIn, r.ringGauge) : '—'],
    ['Origine', r.country || '—'],
    ['Cape', r.wrapper || '—'],
    ['Sous-cape', r.binder || '—'],
    ['Tripe', r.filler || '—'],
    ['Force', r.strength],
    ['Prix moyen', r.priceEstimate > 0 ? `${money(r.priceEstimate, currency)} / unité` : '—'],
  ];

  return (
    <View style={{ gap: spacing.lg }}>
      {low && (
        <Banner
          icon="help-circle"
          tone="warning"
          text={r.tips || 'Identification incertaine : vérifiez les informations ou refaites la photo.'}
        />
      )}

      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
          <Chip label={`Confiance ${Math.max(0, Math.min(100, r.confidence))} %`} icon="sparkles" selected={!low} />
          {cat && <Chip label="Dans le catalogue" icon="checkmark-circle" />}
        </View>
        <T variant="h2">{name}</T>
        <View style={styles.chips}>
          <Chip label={r.strength} />
          <Chip label={r.wrapperShade} color={wrapperColors[r.wrapperShade]} />
          {!!r.country && <Chip label={r.country} />}
        </View>
        {!!r.description && <T variant="bodyMuted" style={{ marginTop: spacing.md }}>{r.description}</T>}
      </Card>

      <View style={{ gap: spacing.sm }}>
        <Button
          label={owned ? `Ajouter au stock (${ownedCount})` : 'Ajouter à ma cave'}
          icon="add-circle"
          size="lg"
          onPress={() => router.push(addHref)}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {cat && (
            <View style={styles.half}>
              <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openCigar(cat.id)} />
            </View>
          )}
          <View style={styles.half}>
            <Button
              label="Noter"
              icon="flame"
              variant="secondary"
              onPress={() => router.push(logHref)}
            />
          </View>
        </View>
      </View>

      <Card>
        <T variant="caption" style={{ marginBottom: spacing.sm }}>Caractéristiques</T>
        {specs.map(([k, v], i) => (
          <View key={k} style={[styles.spec, i === specs.length - 1 && { borderBottomWidth: 0 }]}>
            <T variant="small" style={{ flexShrink: 0 }}>{k}</T>
            <T variant="label" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
          </View>
        ))}
      </Card>

      {r.flavors.length > 0 && (
        <Card>
          <T variant="caption" style={{ marginBottom: spacing.sm }}>Arômes</T>
          <View style={styles.chips}>
            {r.flavors.map((f) => (
              <Chip key={f} label={f} />
            ))}
          </View>
          {r.pairings.length > 0 && (
            <>
              <T variant="caption" style={{ marginTop: spacing.lg, marginBottom: spacing.sm }}>Accords</T>
              <View style={styles.chips}>
                {r.pairings.map((p) => (
                  <Chip key={p} label={p} icon="wine" />
                ))}
              </View>
            </>
          )}
        </Card>
      )}

      <Button label="Scanner un autre cigare" icon="scan" variant="ghost" onPress={onRetry} />
      <T variant="small" style={{ textAlign: 'center', color: colors.textFaint }}>
        Résultat généré par IA : vérifiez avant d'ajouter.
      </T>
    </View>
  );
}

const C = 28;
const styles = StyleSheet.create({
  finder: {
    height: 240,
    borderRadius: radius.xl, borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  finderEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  scanLine: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 3,
    borderRadius: 2, borderCurve: 'continuous',
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.gold },
  tl: { top: 12, left: 12, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 12, right: 12, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 12, left: 12, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 12, right: 12, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  devToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, alignSelf: 'center' },
  devToggleText: { fontFamily: fonts.medium, fontSize: 11, color: colors.textFaint },
  // Two buttons side by side; they stack when the phone is too narrow for both labels.
  half: { flexGrow: 1, flexBasis: 150, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  spec: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});

