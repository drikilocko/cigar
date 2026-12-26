import { Ionicons } from '@expo/vector-icons';
import { openCigar } from '@/components/discover';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button, Card, Chip, Screen, T, TopBar, tap } from '@/components/ui';
import { CodeResult } from '@/components/scan/code-mode';
import { CodeScanner, type CodeScannerHandle } from '@/components/scan/code-scanner';
import { catalogById } from '@/data/catalog';
import { convertPrice, money, sizeLabel } from '@/lib/format';
import { findBrand, matchText, resultFromName, scanByText, toResult } from '@/lib/text-match';
import { findPhoto, type FoundPhoto, isNotCigar, lookupProduct, previewLink, productToResult } from '@/lib/upc';
import { findByBarcode, parseCode } from '@/lib/codes';
import { prepareImage, scanCigar, scanPrice, setPendingPhoto, type ScanError, type ScanResult } from '@/lib/scan';
import { cigarImage } from '@/data/cigar-images';
import { PriceBlock } from '@/components/scan/price-block';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import { MoreToggle } from '@/components/more-toggle';
import { EditPopup } from '@/components/edit-popup';
import { MAX_USER_PHOTOS } from '@/lib/photo-gallery';
import { saveWebImage } from '@/lib/save-image';
import { ChipGroup, Field, formStyles, parseNum } from '@/components/cellar/form';
import { STRENGTHS, VITOLAS, WRAPPER_SHADES } from '@/types';
import type { CollectionItem, Vitola } from '@/types';
import { ConsumeSheet } from '@/components/cellar/consume-sheet';
import { openStockIn } from '@/components/cellar/stock-in-sheet';

/** One scanner: codes (barcode / QR) are read live; the shutter reads the band (text, then AI). */
/**
 * Sticky « Ajouter » + « Rescanner » bar: shown while the result's own buttons are off screen,
 * hidden as soon as they scroll into view (no doubled buttons).
 */
type DockActions = { primary: () => void; rescan: () => void };
const DockCtx = createContext<{
  subscribe: (f: () => void) => () => void;
  show: (label: string | null) => void;
  setActions: (a: DockActions) => void;
} | null>(null);

/** First promise that gives a value (undefined when none does). */
function firstOf<T>(ps: Promise<T | undefined>[]): Promise<T | undefined> {
  return new Promise((resolve) => {
    let left = ps.length;
    if (!left) resolve(undefined);
    const miss = () => { if (--left === 0) resolve(undefined); };
    ps.forEach((p) => p.then((v) => (v ? resolve(v) : miss()), miss));
  });
}

export default function ScanScreen() {
  const listeners = useRef(new Set<() => void>());
  const actions = useRef<DockActions | null>(null);
  const [dock, setDock] = useState<string | null>(null);
  const ctx = useMemo(
    () => ({
      subscribe: (f: () => void) => {
        listeners.current.add(f);
        return () => {
          listeners.current.delete(f);
        };
      },
      show: (label: string | null) => setDock(label),
      setActions: (a: DockActions) => {
        actions.current = a;
      },
    }),
    [],
  );
  return (
    <DockCtx.Provider value={ctx}>
      <Screen
        header={<TopBar title="Scanner" />}
        onScroll={() => listeners.current.forEach((f) => f())}
        scrollEventThrottle={100}
        overlay={dock ? <StickyDock label={dock} onAdd={() => actions.current?.primary()} onRescan={() => actions.current?.rescan()} /> : null}>
        <AiScanScreen />
      </Screen>
    </DockCtx.Provider>
  );
}

function StickyDock({ label, onAdd, onRescan }: { label: string; onAdd: () => void; onRescan: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.dock, { paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.half}>
        <Button label={label} icon="add-circle" onPress={onAdd} />
      </View>
      <View style={styles.half}>
        <Button label="Rescanner" icon="scan" variant="secondary" onPress={onRescan} />
      </View>
    </View>
  );
}

/** AI (Gemini) reads the photo when the on-device reading and the codes found nothing. */
const SCAN_AI = true;

type Phase = 'idle' | 'scanning' | 'result' | 'error' | 'code';
type Source = 'camera' | 'library';

/** Messages for the user; `dev` (setup hints) stays folded under "Détails techniques". */
const ERRORS: Record<ScanError | 'not_found' | 'not_cigar' | 'qr_unknown', { title: string; body: string; dev?: string }> = {
  qr_unknown: { title: 'QR code lu, cigare introuvable', body: 'Le lien de ce QR ne donne pas le nom du cigare, ou sa page n’existe plus. Ouvrez-le, ou ajoutez le cigare à la main.' },
  not_cigar: { title: 'Ce n’est pas un cigare', body: 'Ce produit n’est pas un cigare. Scannez la boîte ou la bague d’un cigare.' },
  not_found: { title: 'Cigare non reconnu', body: 'Rapprochez la bague ou la boîte, bien éclairée, ou ajoutez-le à la main.' },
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
  const [error, setError] = useState<ScanError | 'not_found' | 'not_cigar' | 'qr_unknown'>();
  const [source, setSource] = useState<Source>('camera');
  const [devOpen, setDevOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const cam = useRef<CodeScannerHandle>(null);
  const [code, setCode] = useState<{ raw: string; snapshot: string | null }>();
  // Nothing read after a few seconds of aiming: say what to do instead of a silent viewfinder.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (phase !== 'idle') return;
    const t = setTimeout(() => setStuck(true), 7000);
    return () => {
      clearTimeout(t);
      setStuck(false);
    };
  }, [phase]);
  /** Barcode read with this scan: saved on the cigar when it is added (next scan is instant). */
  const [scanCode, setScanCode] = useState<string>();
  /** Shop photo of the product found from its barcode (suggestion). */
  const [productImage, setProductImage] = useState<string>();
  /** Author and licence of a found (openly licensed) photo, shown under it. */
  const [photoCredit, setPhotoCredit] = useState<string>();
  const [photoOther, setPhotoOther] = useState(false);
  const [shop, setShop] = useState<ShopInfo>();
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /**
   * A barcode or QR came into view. Our own QR or a code already linked in the cave → instant card.
   * Any other code → identify the cigar (frame + code: catalogue first, then AI), like a photo.
   */
  const onCode = async (raw: string) => {
    if (phaseRef.current !== 'idle') return;
    phaseRef.current = 'scanning';
    const p = parseCode(raw);
    const known = p.kind !== 'code' || !!findByBarcode(useStore.getState().items, p.value);
    if (known) {
      const snapshot = (await cam.current?.snapshot().catch(() => null)) ?? null;
      if (snapshot) setPhoto(`data:image/jpeg;base64,${snapshot}`);
      setCode({ raw, snapshot });
      setPhase('code');
      return;
    }
    const shot = await cam.current?.capture().catch(() => null);
    setScanCode(p.kind === 'code' ? p.value : undefined);
    if (!shot) {
      phaseRef.current = 'idle';
      return;
    }
    await analyze(shot.uri, shot.base64, raw);
  };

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
    setScanCode(undefined);
    setSource('camera');
    const shot = await cam.current?.capture();
    if (!shot) return run('camera'); // camera unavailable: fall back to the system camera
    await analyze(shot.uri, shot.base64);
  };

  const analyze = async (uri: string, ready?: string, codeText?: string) => {
    setProductImage(undefined);
    setPhoto(uri);
    setResult(undefined);
    setError(undefined);
    setPhase('scanning');

    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const parsed = codeText ? parseCode(codeText) : undefined;
      const code = parsed?.kind === 'code' ? parsed.value : '';
      const isUrl = /^https?:\/\//i.test(code);
      const done = (r: ScanResult, image?: string) => {
        if (ctrl.signal.aborted) return;
        setProductImage(image || undefined);
        setPhotoCredit(undefined);
        setPhotoOther(false);
        setShop(undefined);
        setResult(r);
        setPhase('result');
        const hasCat = !!cigarImage(r.catalogId);
        // One look-up by name gives the shop price (always shown when it is this exact model)
        // and, when we have no photo of our own, a photo.
        const applyPhoto = (f: FoundPhoto) => {
          void Image.prefetch(f.image);
          setProductImage(f.image);
          setPhotoCredit(f.credit);
          setPhotoOther(!f.sameModel);
        };
        const lookupP = findPhoto(r.brand, r.line, ctrl.signal).then((f) => {
          if (!f || ctrl.signal.aborted) return undefined;
          if (f.shop && f.sameModel && f.priceEur) setShop({ name: f.shop, url: f.source, unit: f.priceEur, box: f.priceBoxEur });
          return f;
        });
        if (hasCat) return;
        const lookup = () => void lookupP.then((f) => f && !ctrl.signal.aborted && applyPhoto(f));
        if (!image) lookup();
        else Image.prefetch(image).then((ok) => { if (!ok) lookup(); }).catch(lookup);
      };
      // Code lookups start at once (no waiting for the text reading); photos are fetched as soon as known.
      const productP = code && !isUrl ? lookupProduct(code, ctrl.signal) : Promise.resolve(undefined);
      const pageP = isUrl ? previewLink(code, ctrl.signal) : Promise.resolve(undefined);
      productP.then((x) => { if (x?.image) void Image.prefetch(x.image); }).catch(() => {});
      pageP.then((x) => { if (x?.image) void Image.prefetch(x.image); }).catch(() => {});

      if (code) {
        // 1. The code itself names the cigar (QR text or link with brand + line).
        const direct = matchText([code]);
        if (direct) return done(toResult(direct.cigar, direct.score), (await pageP)?.image);
        // 2. Box barcode: product database (name + shop photo), then our catalogue for the details.
        const product = await productP;
        if (ctrl.signal.aborted) return;
        if (product && isNotCigar(product.title)) {
          setError('not_cigar');
          setPhase('error');
          return;
        }
        if (product) {
          const m = matchText([product.brand, product.title]);
          return done(m ? toResult(m.cigar, m.score) : productToResult(product), product.image);
        }
        // 3. QR link (brand site): the page's title and photo, then our catalogue.
        const page = await pageP;
        if (ctrl.signal.aborted) return;
        const pm = page && matchText([page.title, page.heading, page.description, page.url]);
        if (page && pm) return done(toResult(pm.cigar, pm.score), page.image);
      }
      // 4 + 5 at the same time (faster): the band read on the device, and the AI on the photo.
      // The first one that names a cigar wins; the other is stopped.
      const aiCtrl = new AbortController();
      ctrl.signal.addEventListener('abort', () => aiCtrl.abort());
      const localP = scanByText(uri, codeText ? [codeText] : []).catch(() => undefined);
      const aiP = SCAN_AI
        ? (ready ? Promise.resolve(ready) : prepareImage(uri).then((x) => x.base64)).then((b64) => scanCigar(b64, aiCtrl.signal, code && !isUrl ? code : undefined))
        : undefined;
      const aiHit = (r: Awaited<NonNullable<typeof aiP>>) => (r.ok && r.result.identified && r.result.brand ? r.result : undefined);
      const hit = await firstOf<{ local?: ScanResult; ai?: ScanResult }>([
        localP.then((l) => (l ? { local: l } : undefined)),
        ...(aiP ? [aiP.then((r) => { const x = aiHit(r); return x ? { ai: x } : undefined; }).catch(() => undefined)] : []),
      ]);
      if (ctrl.signal.aborted) return;
      if (hit?.local) {
        aiCtrl.abort();
        return done(hit.local, (await pageP)?.image);
      }
      if (hit?.ai) return done(hit.ai);
      const page = await pageP;
      if (page) {
        // Not in the catalogue: what the page says, flagged as uncertain, editable in one tap.
        const brand = findBrand([page.title, page.site, page.url]) ?? '';
        const name = (page.title || page.heading).split(/\s[|–-]\s/)[0].replace(/\bcigars?\b/gi, '').trim();
        return done({ ...resultFromName(brand, name), confidence: 40, description: page.description, tips: `Lu sur ${page.site} : touchez le nom pour le corriger.` }, page.image);
      }
      const notFound = () => {
        setError(isUrl ? 'qr_unknown' : 'not_found');
        setPhase('error');
      };
      if (!aiP) return notFound();
      const r = await aiP;
      if (ctrl.signal.aborted) return;
      if (!r.ok && r.error !== 'too_large' && r.error !== 'refused') return notFound();
      if (r.ok && r.result.isCigar === false) {
        setError('not_cigar');
        setPhase('error');
        return;
      }
      if (r.ok) return notFound();
      setError(r.error);
      setPhase('error');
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
    setCode(undefined);
    setScanCode(undefined);
    setProductImage(undefined);
    setPhotoCredit(undefined);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Viewfinder photo={photo} scanning={phase === 'scanning'} live={phase === 'idle'} camRef={cam} onCode={onCode} />

      {phase === 'idle' && stuck && (
        <View style={styles.stuck} accessibilityLiveRegion="polite">
          <Ionicons name="information-circle" size={18} color={colors.gold} />
          <Text style={styles.stuckText}>Code illisible ? Rapprochez-vous (10–15 cm), éclairez, ou prenez la bague en photo.</Text>
        </View>
      )}

      {phase === 'idle' && (
        <View style={styles.shutterRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Importer une photo" hitSlop={10} onPress={() => run('library')} style={({ pressed }) => [styles.sideBtn, pressed && { opacity: 0.7 }]}>
            <Ionicons name="images" size={22} color={colors.text} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Prendre la photo" onPress={shoot} style={({ pressed }) => [styles.shutter, pressed && { transform: [{ scale: 0.92 }] }]}>
            <View style={styles.shutterInner} />
          </Pressable>
          <View style={[styles.sideBtn, { backgroundColor: 'transparent' }]} />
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
          {!!scanCode && /^https?:\/\//i.test(scanCode) && (
            <Button label="Ouvrir le lien du QR" icon="open-outline" variant="secondary" onPress={() => Linking.openURL(scanCode)} />
          )}
          <Button label="Ajouter à la main" icon="add-circle" variant="ghost" onPress={() => router.replace(scanCode ? { pathname: '/item/new', params: { barcode: scanCode } } : '/item/new')} />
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

      {phase === 'code' && code && <CodeResult raw={code.raw} snapshot={code.snapshot} onRestart={reset} />}

      {phase === 'result' && result && <ResultSheet r={result} currency={currency} photo={photo} productImage={productImage} photoCredit={photoCredit} photoOther={photoOther} shop={shop} onPhotoSaved={setProductImage} barcode={scanCode} onRetry={reset} />}
    </View>
  );
}

/** Correct what the scan read: name, format, origin, wrapper, strength, price. */
function ScanEditPopup({ visible, r, unit, currency, onClose, onSave }: {
  visible: boolean; r: ScanResult; unit: number; currency: Parameters<typeof money>[1];
  onClose: () => void; onSave: (patch: Partial<ScanResult> & { unitPrice?: number }) => void;
}) {
  // Fresh draft each time it opens (the parent remounts it with a new key).
  const [d, setD] = useState(() => ({
    brand: r.brand, line: r.line, country: r.country, vitola: r.vitola, shade: r.wrapperShade, strength: r.strength,
    price: unit > 0 ? String(Math.round(unit * 100) / 100).replace('.', ',') : '',
  }));
  return (
    <EditPopup visible={visible} onClose={onClose} title="Corriger">
      {(close) => (
        <>
          <Field label="Marque" value={d.brand} onChangeText={(brand) => setD({ ...d, brand })} placeholder="ex. Cohiba" />
          <Field label="Ligne / modèle" value={d.line} onChangeText={(line) => setD({ ...d, line })} placeholder="ex. Siglo VI" />
          <Field label="Pays" value={d.country} onChangeText={(country) => setD({ ...d, country })} placeholder="ex. Cuba" />
          <ChipGroup label="Format">
            {VITOLAS.map((v) => <Chip key={v} label={v} selected={d.vitola === v} onPress={() => setD({ ...d, vitola: v })} />)}
          </ChipGroup>
          <ChipGroup label="Cape">
            {WRAPPER_SHADES.map((w) => <Chip key={w} label={w} color={wrapperColors[w]} selected={d.shade === w} onPress={() => setD({ ...d, shade: w })} />)}
          </ChipGroup>
          <ChipGroup label="Force">
            {STRENGTHS.map((x) => <Chip key={x} label={x} selected={d.strength === x} onPress={() => setD({ ...d, strength: x })} />)}
          </ChipGroup>
          <Field label={`Prix / pièce (${currency})`} value={d.price} onChangeText={(price) => setD({ ...d, price })} keyboardType="decimal-pad" placeholder="ex. 12,50" />
          <View style={formStyles.actions}>
            <Button label="Annuler" variant="secondary" onPress={close} style={formStyles.actionShort} />
            <Button
              label="Valider"
              icon="checkmark"
              disabled={!d.brand.trim()}
              style={formStyles.actionLong}
              onPress={() => {
                const patch: Partial<ScanResult> & { unitPrice?: number } = { country: d.country.trim(), vitola: d.vitola, wrapperShade: d.shade, strength: d.strength };
                if (d.brand.trim() !== r.brand || d.line.trim() !== r.line) Object.assign(patch, { brand: d.brand.trim(), line: d.line.trim(), catalogId: '' });
                const p = parseNum(d.price);
                if (Number.isFinite(p) && p >= 0 && Math.abs(p - unit) > 0.004) patch.unitPrice = p;
                onSave(patch);
                close();
              }}
            />
          </View>
        </>
      )}
    </EditPopup>
  );
}

/* ---------------------------------------------------------------- viewfinder */

function Viewfinder({ photo, scanning, live, camRef, onCode }: { photo?: string; scanning: boolean; live: boolean; camRef: React.RefObject<CodeScannerHandle | null>; onCode: (raw: string) => void }) {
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
        <>
          <CodeScanner ref={camRef} onCode={onCode} />
          <View pointerEvents="none" style={styles.liveHint}>
            <Text style={styles.liveHintText}>Bague, boîte, code-barres ou QR</Text>
          </View>
        </>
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

type ShopInfo = { name: string; url: string; unit: number; box?: number };

/** Usual cigar sizes (length in inches × ring gauge), for the size drop-down. */
const SIZES: { vitola: Vitola; name: string; l: number; g: number }[] = [
  { vitola: 'Petit Corona', name: 'Petit Corona', l: 4.5, g: 42 },
  { vitola: 'Corona', name: 'Corona', l: 5.5, g: 42 },
  { vitola: 'Corona', name: 'Corona Gorda', l: 5.625, g: 46 },
  { vitola: 'Robusto', name: 'Robusto', l: 5, g: 50 },
  { vitola: 'Robusto', name: 'Robusto Extra', l: 5.5, g: 50 },
  { vitola: 'Robusto', name: 'Short Robusto', l: 4.5, g: 50 },
  { vitola: 'Toro', name: 'Toro', l: 6, g: 50 },
  { vitola: 'Toro', name: 'Toro 52', l: 6, g: 52 },
  { vitola: 'Churchill', name: 'Churchill', l: 7, g: 47 },
  { vitola: 'Churchill', name: 'Double Corona', l: 7.625, g: 49 },
  { vitola: 'Lonsdale', name: 'Lonsdale', l: 6.5, g: 42 },
  { vitola: 'Panatela', name: 'Panatela', l: 6, g: 38 },
  { vitola: 'Panatela', name: 'Petit Panatela', l: 4.5, g: 33 },
  { vitola: 'Lancero', name: 'Lancero', l: 7.5, g: 38 },
  { vitola: 'Torpedo', name: 'Torpedo', l: 6.125, g: 52 },
  { vitola: 'Belicoso', name: 'Belicoso', l: 5.5, g: 52 },
  { vitola: 'Perfecto', name: 'Perfecto', l: 5, g: 48 },
  { vitola: 'Gordo', name: 'Gordo', l: 6, g: 60 },
  { vitola: 'Gordo', name: 'Gordo 56', l: 6, g: 56 },
];

/** Size of the scanned cigar: pick a usual size from the list, or type length (mm) and ring. */
function SizePopup({ visible, lengthIn, ring, onClose, onSave }: { visible: boolean; lengthIn: number; ring: number; onClose: () => void; onSave: (p: { lengthIn: number; ringGauge: number; vitola?: Vitola }) => void }) {
  const [open, setOpen] = useState(false);
  const [mm, setMm] = useState(lengthIn > 0 ? String(Math.round(lengthIn * 25.4)) : '');
  const [g, setG] = useState(ring > 0 ? String(ring) : '');
  const [vit, setVit] = useState<Vitola>();
  const cur = SIZES.find((x) => Math.round(x.l * 25.4) === parseNum(mm) && x.g === parseNum(g));
  return (
    <EditPopup visible={visible} onClose={onClose} title="Taille du cigare">
      {(close) => (
        <View style={{ gap: spacing.md }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={styles.select}>
            <Text style={styles.selectText} numberOfLines={1}>{cur ? `${cur.name} · ${sizeLabel(cur.l, cur.g)}` : 'Choisir une taille'}</Text>
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.gold} />
          </Pressable>
          {open && (
            <View style={styles.selectList}>
              {SIZES.map((x) => {
                const on = cur === x;
                return (
                  <Pressable
                    key={x.name}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: on }}
                    onPress={() => { setMm(String(Math.round(x.l * 25.4))); setG(String(x.g)); setVit(x.vitola); setOpen(false); }}
                    style={({ pressed }) => [styles.selectRow, on && styles.selectRowOn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[styles.selectText, on && { color: colors.gold }]}>{x.name}</Text>
                    <Text style={styles.credit}>{sizeLabel(x.l, x.g)}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Field label="Longueur (mm)" value={mm} onChangeText={(v) => { setMm(v); setVit(undefined); }} keyboardType="number-pad" placeholder="ex. 127" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Cepo (bague)" value={g} onChangeText={(v) => { setG(v); setVit(undefined); }} keyboardType="number-pad" placeholder="ex. 50" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}><Button label="Annuler" variant="secondary" onPress={close} /></View>
            <View style={{ flex: 1 }}>
              <Button
                label="Valider"
                onPress={() => {
                  const l = parseNum(mm);
                  const r2 = parseNum(g);
                  if (Number.isFinite(l) && l > 0 && Number.isFinite(r2) && r2 > 0) onSave({ lengthIn: Math.round((l / 25.4) * 1000) / 1000, ringGauge: Math.round(r2), ...(vit && { vitola: vit }) });
                  close();
                }}
              />
            </View>
          </View>
        </View>
      )}
    </EditPopup>
  );
}

function PhotoChoice({ source, label, selected, onPress, onFail }: { source: number | { uri: string }; label: string; selected: boolean; onPress: () => void; onFail?: () => void }) {
  // Shop / site photos can be gone or blocked: say so instead of an empty frame.
  const [failed, setFailed] = useState(false);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected, disabled: failed }} accessibilityLabel={failed ? `${label} : indisponible` : label} disabled={failed} onPress={onPress} style={[styles.choice, selected && !failed && styles.choiceOn, failed && { opacity: 0.6 }]}>
      {failed ? (
        <View style={[styles.choiceImg, styles.choiceOff]}>
          <Ionicons name="image-outline" size={22} color={colors.textFaint} />
          <Text style={styles.choiceOffText}>Photo indisponible</Text>
        </View>
      ) : (
        <Image source={source} style={styles.choiceImg} contentFit="cover" transition={0} onError={() => { setFailed(true); onFail?.(); }} />
      )}
      <Text style={[styles.choiceText, selected && { color: colors.gold }]} numberOfLines={1}>{label}</Text>
      {selected && !failed && (
        <View style={styles.choiceCheck}>
          <Ionicons name="checkmark" size={14} color="#1A120B" />
        </View>
      )}
    </Pressable>
  );
}

function ResultSheet({ r: scanned, currency, photo, productImage, photoCredit, photoOther, shop, onPhotoSaved, barcode, onRetry }: { r: ScanResult; currency: Parameters<typeof money>[1]; photo?: string; productImage?: string; photoCredit?: string; photoOther?: boolean; shop?: ShopInfo; onPhotoSaved: (uri: string) => void; barcode?: string; onRetry: () => void }) {
  // Tap any value to correct it right here (pop-up, Annuler / Valider): no edit mode.
  const [fix, setFix] = useState<Partial<ScanResult> & { unitPrice?: number }>({});
  const [editOpen, setEditOpen] = useState(false);
  const [editKey, setEditKey] = useState(0);
  const openEdit = () => {
    setEditKey((k) => k + 1);
    setEditOpen(true);
  };
  const r: ScanResult = { ...scanned, ...fix };
  // A corrected name means the catalogue match was wrong.
  const cat = r.catalogId && fix.brand === undefined && fix.line === undefined ? catalogById(r.catalogId) : undefined;
  const items = useStore((s) => s.items);
  // Already in the cave: add a lot to that card instead of creating a duplicate, and log from its stock.
  const mine = cat ? items.filter((i) => i.catalogId === cat.id) : [];
  const owned = mine.find((i) => stockOf(i) > 0) ?? mine[0];
  const ownedCount = mine.reduce((n, i) => n + stockOf(i), 0);
  const name = [r.brand, r.line].filter(Boolean).join(' ') || 'Cigare inconnu';
  const low = !r.identified || r.confidence < 50;
  const cur = currency ?? 'EUR';
  // A shop's price for this exact model is the real, current price: it comes first.
  const auto = shop
    ? { unit: convertPrice(shop.unit, 'EUR', cur), box: convertPrice(shop.box ?? 0, 'EUR', cur), count: shop.box && shop.unit ? Math.round(shop.box / shop.unit) : 0 }
    : scanPrice(r, cat, cur);
  const price = fix.unitPrice !== undefined ? { ...auto, unit: fix.unitPrice, box: auto.count ? fix.unitPrice * auto.count : 0 } : auto;
  const catImg = cigarImage(cat?.id);
  // Default picture: the catalogue photo when known, else the user's own scan photo.
  // Default follows the best photo available, even one that arrives after the sheet; a tap overrides it.
  const [chosen, setPick] = useState<'catalog' | 'product' | 'mine'>();
  const pick = chosen ?? (catImg ? 'catalog' : productImage ? 'product' : 'mine');
  const [more, setMore] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [sizeKey, setSizeKey] = useState(0);
  const [smoke, setSmoke] = useState<CollectionItem | null>(null);

  // « Voir la fiche »: the cigar page opens with the detected photo as its main photo — first as
  // the web link, then swapped for the light WebP saved into the app.
  const updateItem = useStore((s) => s.updateItem);
  const openSheet = (choice: typeof pick = pick) => {
    const uri = choice === 'product' ? productImage : choice === 'mine' ? photo : undefined;
    if (cat) {
      if (uri) {
        const st = useStore.getState();
        const cur = st.catalogPhotos?.[cat.id] ?? [];
        if (!cur.includes(uri) && cur.length < MAX_USER_PHOTOS) st.setCatalogPhotos(cat.id, [...cur, uri]);
        if (cur.includes(uri) || cur.length < MAX_USER_PHOTOS) st.setCatalogCover(cat.id, { main: uri });
        void saveWebImage(uri).then((data) => {
          if (!data || data === uri) return;
          const s2 = useStore.getState();
          const now = s2.catalogPhotos?.[cat.id] ?? [];
          if (!now.includes(uri)) return;
          s2.setCatalogPhotos(cat.id, now.includes(data) ? now.filter((x) => x !== uri) : now.map((x) => (x === uri ? data : x)));
          if (s2.catalogCover?.[cat.id]?.main === uri) s2.setCatalogCover(cat.id, { main: data });
        });
      }
      return openCigar(cat.id);
    }
    if (owned) {
      if (uri && !owned.photoUri) updateItem(owned.id, { photoUri: uri });
      router.push({ pathname: '/item/[id]', params: { id: owned.id } });
    }
  };

  const addHref: Href = owned && cat
    ? { pathname: '/item/new', params: { catalogId: cat.id, restock: owned.id, ...(barcode && { barcode }) } }
    : cat
    ? { pathname: '/item/new', params: { catalogId: cat.id, ...(barcode && { barcode }) } }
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
          ...(barcode && { barcode }),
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
    ['Cape', [r.wrapper, r.wrapperShade].filter(Boolean).join(' · ') || '—'],
    ['Sous-cape', r.binder || '—'],
    ['Tripe', r.filler || '—'],
    ['Force', r.strength],
  ];

  const addNew = () => {
    if (cat && pick === 'catalog' && !barcode) return openStockIn({ catalogId: cat.id });
    setPendingPhoto(pick === 'mine' ? photo : pick === 'product' ? productImage : undefined);
    router.push(addHref);
  };
  const primary = owned ? { label: 'Restocker', run: () => openStockIn({ item: owned }) } : { label: 'Ajouter', run: addNew };

  // Sticky dock: on while the action buttons below are off screen.
  const dockCtx = useContext(DockCtx);
  const actionsRef = useRef<React.ComponentRef<typeof View>>(null);
  const { height: winH } = useWindowDimensions();
  useEffect(() => {
    dockCtx?.setActions({ primary: primary.run, rescan: onRetry });
  });
  useEffect(() => {
    if (!dockCtx) return;
    const check = () =>
      actionsRef.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        const onScreen = h > 0 && y < winH - 80 && y + h > 80;
        dockCtx.show(onScreen ? null : primary.label);
      });
    const off = dockCtx.subscribe(check);
    const t = setTimeout(check, 450);
    return () => {
      off();
      clearTimeout(t);
      dockCtx.show(null);
    };
  }, [dockCtx, winH, primary.label]);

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
        <Pressable accessibilityRole="button" accessibilityLabel={`${name}, modifier`} onPress={openEdit} style={({ pressed }) => [styles.editable, pressed && { opacity: 0.7 }]}>
          <T variant="h2" style={{ flexShrink: 1 }}>{name}</T>
          <Ionicons name="pencil" size={15} color={colors.textFaint} />
        </Pressable>
        {!owned && (catImg || productImage || photo) && (
          <>
            <View style={styles.photoPick}>
              {catImg && <PhotoChoice source={catImg.src} label="Photo du catalogue" selected={pick === 'catalog'} onPress={() => setPick('catalog')} />}
              {productImage && <PhotoChoice source={{ uri: productImage }} label={photoOther ? 'Photo de la marque' : 'Photo du produit'} selected={pick === 'product'} onPress={() => { setPick('product'); if (cat || owned) openSheet('product'); }} onFail={() => pick === 'product' && setPick('mine')} />}
              {photo && <PhotoChoice source={{ uri: photo }} label="Ma photo" selected={pick === 'mine'} onPress={() => setPick('mine')} />}
            </View>
            {!!photoCredit && pick === 'product' && <Text style={styles.credit} numberOfLines={2}>{photoOther ? 'Autre modèle de la marque · ' : ''}Photo : {photoCredit}</Text>}
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Modifier le prix" onPress={openEdit} style={({ pressed }) => [{ marginTop: spacing.md }, pressed && { opacity: 0.7 }]}>
          <PriceBlock {...price} currency={currency ?? 'EUR'} estimate={!cat && !shop} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Modifier la taille" onPress={() => { setSizeKey((k) => k + 1); setSizeOpen(true); }} style={({ pressed }) => [styles.sizeRow, pressed && { opacity: 0.7 }]}>
          <Ionicons name="resize-outline" size={16} color={colors.gold} />
          <Text style={styles.sizeText}>{r.lengthIn > 0 && r.ringGauge > 0 ? `Taille : ${sizeLabel(r.lengthIn, r.ringGauge)}` : 'Ajouter la taille'}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
        </Pressable>
        {!!shop && fix.unitPrice === undefined && (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(shop.url).catch(() => {})} hitSlop={8}>
            <Text style={styles.credit}>Prix sur {shop.name} ›</Text>
          </Pressable>
        )}
        {!!r.description && <T variant="bodyMuted" style={{ marginTop: spacing.md }}>{r.description}</T>}
      </Card>

      <View ref={actionsRef} style={{ gap: spacing.sm }}>
        {owned && stockOf(owned) > 0 ? (
          <>
            <Button label={`Fumer (${ownedCount} en cave)`} icon="flame" size="lg" onPress={() => setSmoke(owned)} />
            <View style={styles.actionsRow}>
              <View style={styles.half}>
                <Button label="Restocker" icon="add-circle" variant="secondary" onPress={() => openStockIn({ item: owned })} />
              </View>
              <View style={styles.half}>
                <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openSheet()} />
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
                  <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openSheet()} />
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
              onPress={addNew}
            />
            <View style={styles.actionsRow}>
              <View style={styles.half}>
                <Button label="Noter" icon="create-outline" variant="secondary" onPress={() => router.push(logHref)} />
              </View>
              {cat && (
                <View style={styles.half}>
                  <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => openSheet()} />
                </View>
              )}
            </View>
          </>
        )}
      </View>

      <Button label="Scanner un autre cigare" icon="scan" variant="ghost" onPress={onRetry} />
      <MoreToggle open={more} onToggle={() => setMore((o) => !o)} />
      {more && (<>
      <Card>
        <T variant="caption" style={{ marginBottom: spacing.sm }}>Caractéristiques</T>
        {specs.map(([k, v], i) => (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={`${k} : ${v}, modifier`} onPress={openEdit} style={({ pressed }) => [styles.spec, i === specs.length - 1 && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}>
            <T variant="small" style={{ flexShrink: 0 }}>{k}</T>
            <T variant="label" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
          </Pressable>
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
      </>)}
      <T variant="small" style={{ textAlign: 'center', color: colors.textFaint }}>
        Résultat généré par IA : vérifiez avant d'ajouter.
      </T>
      <SizePopup key={`size-${sizeKey}`} visible={sizeOpen} lengthIn={r.lengthIn} ring={r.ringGauge} onClose={() => setSizeOpen(false)} onSave={(p) => setFix((f) => ({ ...f, ...p }))} />
      <ScanEditPopup key={editKey} visible={editOpen} r={r} unit={price.unit} currency={currency ?? 'EUR'} onClose={() => setEditOpen(false)} onSave={(patch) => setFix((f) => ({ ...f, ...patch }))} />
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
  credit: { fontFamily: fonts.medium, fontSize: 11, color: colors.textFaint, marginTop: spacing.xs },
  choiceOff: { alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surfaceHigh },
  choiceOffText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textFaint, textAlign: 'center' },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  sizeText: { flex: 1, color: colors.text, fontSize: 15 },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(212,175,106,0.35)' },
  selectText: { flex: 1, color: colors.text, fontSize: 15 },
  selectList: { maxHeight: 260, borderRadius: 14, overflow: 'scroll', backgroundColor: 'rgba(255,255,255,0.05)' },
  selectRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 14, gap: 8 },
  selectRowOn: { backgroundColor: 'rgba(212,175,106,0.12)' },
  detailImg: { width: '100%', aspectRatio: 1, borderRadius: 16, backgroundColor: '#0D0D0D' },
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
  editable: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  dock: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: spacing.sm,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  stuck: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.goldSoft },
  stuckText: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  liveHint: { position: 'absolute', left: 0, right: 0, bottom: spacing.md, alignItems: 'center' },
  liveHintText: { fontFamily: fonts.medium, fontSize: 12.5, color: '#fff', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl },
  sideBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.gold },
});

