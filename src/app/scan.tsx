import { Ionicons } from '@expo/vector-icons';
import { openCigar } from '@/components/discover';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, Chip, Screen, Segmented, T, TopBar, tap } from '@/components/ui';
import { CodeMode } from '@/components/scan/code-mode';
import { LiveCamera, type LiveCameraHandle } from '@/components/scan/live-camera';
import { catalogById } from '@/data/catalog';
import { money, sizeLabel } from '@/lib/format';
import { prepareImage, scanCigar, scanPrice, setPendingPhoto, type ScanError, type ScanResult } from '@/lib/scan';
import { cigarImage } from '@/data/cigar-images';
import { findCigarImage, type WebImage } from '@/lib/web-image';
import { PriceBlock } from '@/components/scan/price-block';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CollectionItem } from '@/types';
import { ConsumeSheet } from '@/components/cellar/consume-sheet';
import { openStockIn } from '@/components/cellar/stock-in-sheet';

type Mode = 'photo' | 'code';

export default function ScanScreen() {
  const { mode: initial } = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(initial === 'code' ? 'code' : 'photo');
  return (
    <Screen header={<TopBar title="Scanner" />}>
      <Segmented<Mode>
        options={[
          { key: 'photo', label: 'Photo IA' },
          { key: 'code', label: 'Code-barres · QR' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'photo' ? <AiScanScreen /> : <CodeMode />}
    </Screen>
  );
}

type Phase = 'idle' | 'scanning' | 'result' | 'error';
type Source = 'camera' | 'library';

/** Messages for the user; `dev` (setup hints) stays folded under "Détails techniques". */
const ERRORS: Record<ScanError, { title: string; body: string; dev?: string }> = {
  no_key: {
    title: 'Scan indisponible',
    body: "Le scan IA n'est pas encore activé sur cet appareil. Vous pouvez noter ou ajouter le cigare sans scan.",
    dev: 'Le serveur de scan n’a pas de clé API : ajoutez GEMINI_API_KEY dans vitola/.env puis relancez « npm run pc ».',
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
 * AI scan: photo of the band → Gemini (via the PC server) identifies the cigar → full sheet with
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
  const cam = useRef<LiveCameraHandle>(null);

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

    await analyze(picked.assets[0].uri);
  };

  /** Live camera shutter: grab the frame and analyse it right away. */
  const shoot = async () => {
    tap();
    setSource('camera');
    const shot = await cam.current?.capture();
    if (!shot) return run('camera'); // camera unavailable: fall back to the system camera
    await analyze(shot.uri, shot.base64);
  };

  const analyze = async (uri: string, ready?: string) => {
    setPhoto(uri);
    setResult(undefined);
    setError(undefined);
    setPhase('scanning');

    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const base64 = ready ?? (await prepareImage(uri)).base64;
      const r = await scanCigar(base64, ctrl.signal);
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
    <View style={{ gap: spacing.lg }}>
      <Viewfinder photo={photo} scanning={phase === 'scanning'} live={phase === 'idle'} camRef={cam} />

      {phase === 'idle' && (
        <View style={{ gap: spacing.md }}>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            Cadrez la bague, bien éclairée.
          </T>
          <Button label="Prendre la photo" icon="camera" size="lg" onPress={shoot} />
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
          <Button label="Réessayer" icon={source === 'camera' ? 'camera' : 'images'} onPress={source === 'camera' ? reset : () => run(source)} />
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

      {phase === 'result' && result && <ResultSheet r={result} currency={currency} photo={photo} onRetry={reset} />}
    </View>
  );
}

/* ---------------------------------------------------------------- viewfinder */

function Viewfinder({ photo, scanning, live, camRef }: { photo?: string; scanning: boolean; live: boolean; camRef: React.RefObject<LiveCameraHandle | null> }) {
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
      ) : live ? (
        <LiveCamera ref={camRef} />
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

function PhotoChoice({ source, label, selected, onPress }: { source: number | { uri: string }; label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress} style={[styles.choice, selected && styles.choiceOn]}>
      <Image source={source} style={styles.choiceImg} contentFit="cover" transition={0} />
      <Text style={[styles.choiceText, selected && { color: colors.gold }]} numberOfLines={1}>{label}</Text>
      {selected && (
        <View style={styles.choiceCheck}>
          <Ionicons name="checkmark" size={14} color="#1A120B" />
        </View>
      )}
    </Pressable>
  );
}

function ResultSheet({ r, currency, photo, onRetry }: { r: ScanResult; currency: Parameters<typeof money>[1]; photo?: string; onRetry: () => void }) {
  const cat = r.catalogId ? catalogById(r.catalogId) : undefined;
  const items = useStore((s) => s.items);
  // Already in the cave: add a lot to that card instead of creating a duplicate, and log from its stock.
  const mine = cat ? items.filter((i) => i.catalogId === cat.id) : [];
  const owned = mine.find((i) => stockOf(i) > 0) ?? mine[0];
  const ownedCount = mine.reduce((n, i) => n + stockOf(i), 0);
  const name = [r.brand, r.line].filter(Boolean).join(' ') || 'Cigare inconnu';
  const low = !r.identified || r.confidence < 50;
  const price = scanPrice(r, cat, currency ?? 'EUR');
  const catImg = cigarImage(cat?.id);
  // Default picture: the catalogue photo when known, else the user's own scan photo.
  const [pick, setPick] = useState<'catalog' | 'web' | 'mine'>(catImg ? 'catalog' : 'mine');
  // No catalogue photo: look for an openly licensed one on Wikimedia Commons (no key, ~1 s).
  const [web, setWeb] = useState<WebImage | null>(null);
  useEffect(() => {
    if (catImg || !r.brand) return;
    let alive = true;
    findCigarImage(r.brand, r.line).then((img) => {
      if (!alive || !img) return;
      setWeb(img);
      setPick((p) => (p === 'mine' ? 'web' : p));
    });
    return () => {
      alive = false;
    };
  }, [catImg, r.brand, r.line]);
  const [smoke, setSmoke] = useState<CollectionItem | null>(null);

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
          price: price.unit ? String(Math.round(price.unit * 100) / 100) : '',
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
        {!owned && (catImg || web || photo) && (
          <>
            <View style={styles.photoPick}>
              {catImg && <PhotoChoice source={catImg.src} label="Photo du catalogue" selected={pick === 'catalog'} onPress={() => setPick('catalog')} />}
              {web && <PhotoChoice source={{ uri: web.url }} label="Photo du web" selected={pick === 'web'} onPress={() => setPick('web')} />}
              {photo && <PhotoChoice source={{ uri: photo }} label="Ma photo" selected={pick === 'mine'} onPress={() => setPick('mine')} />}
            </View>
            {pick === 'web' && web && (
              <T variant="small" style={{ marginTop: 4, color: colors.textFaint }} numberOfLines={1}>
                {web.author} · {web.license}
              </T>
            )}
          </>
        )}
        <View style={{ marginTop: spacing.md }}>
          <PriceBlock {...price} currency={currency ?? 'EUR'} estimate={!cat} />
        </View>
        {!!r.description && <T variant="bodyMuted" style={{ marginTop: spacing.md }}>{r.description}</T>}
      </Card>

      <View style={{ gap: spacing.sm }}>
        {owned && stockOf(owned) > 0 ? (
          <>
            <Button label={`Fumer (${ownedCount} en cave)`} icon="flame" size="lg" onPress={() => setSmoke(owned)} />
            <View style={styles.actionsRow}>
              <View style={styles.half}>
                <Button label="Restocker" icon="add-circle" variant="secondary" onPress={() => openStockIn({ item: owned })} />
              </View>
              <View style={styles.half}>
                <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => (cat ? openCigar(cat.id) : router.push({ pathname: '/item/[id]', params: { id: owned.id } }))} />
              </View>
            </View>
          </>
        ) : owned ? (
          <>
            <Button label="Restocker" icon="add-circle" size="lg" onPress={() => openStockIn({ item: owned })} />
            <View style={styles.actionsRow}>
              <View style={styles.half}>
                <Button label="Noter" icon="create-outline" variant="secondary" onPress={() => router.push(logHref)} />
              </View>
              {cat && (
                <View style={styles.half}>
                  <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openCigar(cat.id)} />
                </View>
              )}
            </View>
          </>
        ) : (
          <>
            <Button
              label="Ajouter à ma cave"
              icon="add-circle"
              size="lg"
              onPress={() => {
                if (cat && pick === 'catalog') return openStockIn({ catalogId: cat.id });
                setPendingPhoto(pick === 'web' ? web?.url : photo);
                router.push(addHref);
              }}
            />
            <View style={styles.actionsRow}>
              <View style={styles.half}>
                <Button label="Noter" icon="create-outline" variant="secondary" onPress={() => router.push(logHref)} />
              </View>
              {cat && (
                <View style={styles.half}>
                  <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openCigar(cat.id)} />
                </View>
              )}
            </View>
          </>
        )}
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
      <ConsumeSheet item={smoke} onClose={() => setSmoke(null)} />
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
  photoPick: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  choice: { flex: 1, minWidth: 0, maxWidth: 180, padding: 6, gap: 6, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surface },
  choiceOn: { borderColor: colors.gold },
  choiceImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, borderCurve: 'continuous' },
  choiceText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  choiceCheck: { position: 'absolute', top: 12, right: 12, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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

