import { Ionicons } from '@expo/vector-icons';
import { takePendingPhoto } from '@/lib/scan';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ChipGroup,
  DateField,
  fmtNum,
  Field,
  PriceField,
  QTY_PRESETS,
  QuantityField,
  SheetHeader,
  formStyles,
  notify,
  parseNum,
  todayISO,
} from '@/components/cellar/form';
import { Button, Card, Chip, CigarThumb, T, tap } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { MoreToggle } from '@/components/more-toggle';
import { PhotoPicker, StepFooter, StepIndicator } from '@/components/cellar/create-steps';
import { CATALOG, catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { money } from '@/lib/format';
import { getPhotos } from '@/lib/photos';
import { uid } from '@/lib/id';
import { fold } from '@/lib/text';
import { usePersisted } from '@/lib/use-persisted';
import { MAX_USER_PHOTOS } from '@/lib/photo-gallery';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import { STRENGTHS, type CatalogCigar, type CollectionItem, type Strength, type Vitola, type WrapperShade } from '@/types';

const VITOLAS: Vitola[] = [
  'Robusto', 'Corona', 'Petit Corona', 'Churchill', 'Toro', 'Lancero',
  'Torpedo', 'Belicoso', 'Perfecto', 'Gordo', 'Lonsdale', 'Panatela',
];
const SHADES = Object.keys(wrapperColors) as WrapperShade[];
/** Stored humidor choice meaning "Aucun". */
const NO_HUMIDOR = '';
/** A remembered purchase date is reused for this long (one shopping session), then back to today. */
const DATE_MEMORY_MS = 6 * 3_600_000;
const SYMBOL = { EUR: '€', USD: '$' } as const;

type Step = 'pick' | 'manual' | 'photo' | 'details' | 'done';
const STEPS = ['Cigare', 'Photo', 'Détails'];
type Saved = { id: string; name: string; qty: number; restocked: boolean };

const sameIdentity = (i: CollectionItem, c: { brand: string; line: string; vitola: Vitola }) =>
  fold(i.brand.trim()) === fold(c.brand.trim()) && fold(i.line.trim()) === fold(c.line.trim()) && i.vitola === c.vitola;

const newestLot = (i: CollectionItem) => [...i.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];

export default function NewItem() {
  // Prefill from the AI scan / catalog (catalogId or identity), a humidor, or a restock of a cave card.
  const params = useLocalSearchParams<{
    catalogId?: string; brand?: string; line?: string; vitola?: string; country?: string;
    shade?: string; strength?: string; price?: string; humidorId?: string; restock?: string; barcode?: string;
  }>();
  const insets = useSafeAreaInsets();
  // The sheet header keeps ~96 px on each side for Annuler / Enregistrer: short titles on small phones.
  const narrow = useWindowDimensions().width < 400;
  const humidors = useStore((s) => s.humidors);
  const items = useStore((s) => s.items);
  const currency = useStore((s) => s.settings.currency);
  const autoAlerts = useStore((s) => s.settings.autoStockAlerts ?? true);
  const alertThreshold = useStore((s) => s.settings.defaultAlertThreshold ?? 2);
  const addItem = useStore((s) => s.addItem);
  const addLot = useStore((s) => s.addLot);
  const updateItem = useStore((s) => s.updateItem);

  // ?restock=<itemId>: add a lot to that card, prefilled from its last purchase.
  const restock = useMemo(() => (params.restock ? items.find((i) => i.id === params.restock) : undefined), [items, params.restock]);
  const [restockLot] = useState(() => restock && newestLot(restock));
  const preset = restock ? undefined : catalogById(params.catalogId);
  const scanned = !restock && !preset && !!params.brand;
  const [step, setStep] = useState<Step>(restock || preset ? 'details' : scanned ? 'manual' : 'pick');
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<CatalogCigar | undefined>(preset);
  /** The user chose "Créer une carte séparée" although the cigar is already in the cave. */
  const [separate, setSeparate] = useState(false);
  const [saved, setSaved] = useState<Saved>();
  /** Notes are optional: folded away so the purchase is 3 fields and one button. */
  const [more, setMore] = useState(false);
  const ORDER: Step[] = ['pick', 'manual', 'photo', 'details', 'done'];
  const [dir, setDir] = useState(0);
  const [prevStep, setPrevStep] = useState(step);
  if (prevStep !== step) {
    setPrevStep(step);
    setDir(ORDER.indexOf(step) >= ORDER.indexOf(prevStep) ? 1 : -1);
  }

  // manual identity
  const [brand, setBrand] = useState(params.brand ?? '');
  const [line, setLine] = useState(params.line ?? '');
  const [vitola, setVitola] = useState<Vitola>(VITOLAS.includes(params.vitola as Vitola) ? (params.vitola as Vitola) : 'Robusto');
  const [country, setCountry] = useState(params.country ?? '');
  const [shade, setShade] = useState<WrapperShade>(SHADES.includes(params.shade as WrapperShade) ? (params.shade as WrapperShade) : 'Colorado');
  const [strength, setStrength] = useState<Strength>(STRENGTHS.includes(params.strength as Strength) ? (params.strength as Strength) : 'Moyenne');

  // purchase details
  const [qty, setQty] = useState(restockLot?.quantity || 5);
  const [price, setPrice] = useState(
    restockLot ? (restockLot.pricePaid ? fmtNum(restockLot.pricePaid) : '') : preset ? fmtNum(preset.priceSingle) : (params.price ?? ''),
  );
  // A scan hands over its photo of the cigar: preselected, the user can change or remove it.
  const [photoUris, setPhotoUris] = useState<string[]>(() => {
    const p = takePendingPhoto();
    return p ? [p] : [];
  });
  const [notes, setNotes] = useState('');

  // Cold start on /item/new?restock=… (store hydrating): prefill once the card shows up.
  const [restockReady, setRestockReady] = useState(!!restock);
  useEffect(() => {
    if (!restock || restockReady) return;
    setRestockReady(true);
    const l = newestLot(restock);
    if (l) {
      setQty(l.quantity || 5);
      setPrice(l.pricePaid ? fmtNum(l.pricePaid) : '');
    }
    setStep('details');
  }, [restock, restockReady]);

  // Humidor & date: explicit choice > route param > last used (device pref) > first humidor / today.
  const [lastHumidor, rememberHumidor] = usePersisted<string | null>('item-new:humidor', null);
  const [lastDate, rememberDate] = usePersisted<{ iso: string; at: number } | null>('item-new:date', null);
  const [pickedHumidor, setPickedHumidor] = useState<string | undefined>(
    humidors.some((h) => h.id === params.humidorId) ? params.humidorId : undefined,
  );
  const [pickedDate, setPickedDate] = useState<string>();
  const humidorOk = (id: string | null | undefined) => id === NO_HUMIDOR || humidors.some((h) => h.id === id);
  const humidorChoice = humidorOk(pickedHumidor) ? pickedHumidor! : humidorOk(lastHumidor) ? lastHumidor! : (humidors[0]?.id ?? NO_HUMIDOR);
  const humidorId = humidorChoice || undefined;
  const [today] = useState(todayISO);
  const purchasedAt = pickedDate ?? (lastDate && Date.now() - lastDate.at < DATE_MEMORY_MS ? lastDate.iso : today);

  const owned = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) if (i.catalogId) m.set(i.catalogId, (m.get(i.catalogId) ?? 0) + stockOf(i));
    return m;
  }, [items]);

  const results = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return CATALOG;
    return CATALOG.filter((c) => fold(`${c.brand} ${c.line} ${c.vitola} ${c.country}`).includes(q));
  }, [query]);

  const identity = restock
    ? { brand: restock.brand, line: restock.line, vitola: restock.vitola, country: restock.country, wrapperShade: restock.wrapperShade, strength: restock.strength }
    : catalog
      ? { brand: catalog.brand, line: catalog.line, vitola: catalog.vitola, country: catalog.country, wrapperShade: catalog.wrapperShade, strength: catalog.strength }
      : { brand: brand.trim(), line: line.trim(), vitola, country: country.trim() || 'Inconnu', wrapperShade: shade, strength };

  // Already in the cave? Then the purchase becomes a new lot on that card (no duplicate card).
  const existing = useMemo(() => {
    if (restock) return items.find((i) => i.id === restock.id);
    if (step !== 'details' && step !== 'photo') return undefined;
    return (catalog && items.find((i) => i.catalogId === catalog.id)) ?? items.find((i) => sameIdentity(i, identity));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restock, step, catalog, items, identity.brand, identity.line, identity.vitola]);
  const target = existing && !separate ? existing : undefined;

  const catalogCurrency = catalog?.currency ?? currency;
  const priceHint =
    catalog && !target && catalogCurrency !== currency && price === fmtNum(catalog.priceSingle)
      ? `Prix public indicatif en ${SYMBOL[catalogCurrency as keyof typeof SYMBOL] ?? catalogCurrency} — modifiez si besoin`
      : undefined;
  const presets = catalog?.boxCount && !QTY_PRESETS.includes(catalog.boxCount)
    ? [...QTY_PRESETS, catalog.boxCount].sort((a, b) => a - b)
    : QTY_PRESETS;

  const choose = (c: CatalogCigar) => {
    tap();
    setCatalog(c);
    setSeparate(false);
    setPrice(fmtNum(c.priceSingle));
    setStep('photo');
  };

  const startManual = (prefill?: string) => {
    tap();
    setCatalog(undefined);
    setSeparate(false);
    if (prefill) setBrand(prefill);
    setStep('manual');
  };

  /** « Terminer » on the final screen: the home page, whatever opened the form. */
  const goHome = () => router.dismissTo('/');
  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'cave' } }));
  const addPhotos = async (source: 'camera' | 'library') => {
    const remaining = MAX_USER_PHOTOS - photoUris.length;
    if (remaining <= 0) return;
    const uris = await getPhotos(source, remaining);
    if (uris.length) setPhotoUris((current) => [...current, ...uris].slice(0, MAX_USER_PHOTOS));
  };
  /** « Reprendre » / « Changer »: replaces the main photo (picker opened inside the tap on web). */
  const replaceMain = (source: 'camera' | 'library') => {
    void getPhotos(source, 1).then((uris) => {
      if (uris[0]) setPhotoUris((current) => [uris[0], ...current.slice(1)]);
    });
  };
  // Optional photo; a licensed catalog photo (or the card already in the cave) is pre-selected.
  const catalogImg = cigarImage(catalog?.id);
  const photoSource = photoUris[0] ? { uri: photoUris[0] } : catalogImg ? catalogImg.src : existing?.photoUri ? { uri: existing.photoUri } : undefined;
  const hasPhoto = !!photoSource;

  const manualValid = brand.trim().length > 0 && line.trim().length > 0;
  const name = `${identity.brand} ${identity.line}`.trim();

  const save = () => {
    if (!identity.brand) {
      notify('Information manquante', 'Indiquez au moins la marque du cigare.');
      return;
    }
    const p = parseNum(price);
    const lot = { quantity: qty, pricePaid: Number.isFinite(p) ? p : 0, purchasedAt };
    rememberDate({ iso: purchasedAt, at: Date.now() });
    if (target) {
      addLot(target.id, lot);
      if (photoUris[0] && !target.photoUri) updateItem(target.id, { photoUri: photoUris[0], photos: photoUris.slice(1) });
      if (params.barcode && !target.barcode) updateItem(target.id, { barcode: params.barcode });
      // A direct restock (alert, cigar sheet, scan) goes straight back to where it came from.
      if (restock) return close();
      setSaved({ id: target.id, name, qty, restocked: true });
      setStep('done');
      return;
    }
    rememberHumidor(humidorChoice);
    const now = todayISO();
    const id = addItem({
      ...identity,
      catalogId: catalog?.id,
      barcode: params.barcode || undefined,
      humidorId,
      photoUri: photoUris[0],
      photos: photoUris.slice(1),
      notes: notes.trim() || undefined,
      restingSince: now,
      // Auto alert is on unless the user turned it off (undefined = default on).
      stockAlert: autoAlerts ? { threshold: alertThreshold, createdAt: now, updatedAt: now } : undefined,
      lots: [{ id: uid(), ...lot }],
    });
    setSaved({ id, name, qty, restocked: false });
    setStep('done');
  };

  /** "Ajouter un autre": back to the picker, humidor and date kept. */
  const addAnother = () => {
    setCatalog(undefined);
    setSeparate(false);
    setQuery('');
    setBrand('');
    setLine('');
    setCountry('');
    setQty(5);
    setPrice('');
    setPhotoUris([]);
    setNotes('');
    setPickedDate(purchasedAt);
    setStep('pick');
  };

  const back = () => {
    if (step === 'details' && !preset && !restock) setStep('photo');
    else if (step === 'photo') setStep(catalog ? 'pick' : 'manual');
    else if (step === 'manual') setStep('pick');
    else close();
  };

  const title =
    step === 'done'
      ? 'Ajouté'
      : step === 'pick'
        ? narrow ? 'Ajouter' : 'Ajouter à ma cave'
        : step === 'manual'
          ? narrow ? 'Identité' : 'Saisie manuelle'
          : step === 'photo'
            ? 'Photo'
          : target ? (narrow ? 'Stock' : 'Ajouter au stock') : narrow ? 'Achat' : 'Nouveau cigare';

  const header = (
    <SheetHeader
      title={title}
      onCancel={close}
      onSave={step === 'details' ? save : step === 'done' ? goHome : undefined}
      saveLabel={step === 'done' ? 'Terminer' : target ? 'Ajouter' : 'Enregistrer'}
      canSave={!!identity.brand}
    />
  );

  const manualLabel = query.trim() ? `Créer « ${query.trim()} »` : 'Saisie manuelle';

  // Guided flow: 1 Cigare (catalog or manual) · 2 Photo · 3 Détails. Restock / preset open on Détails.
  const guided = !restock && !preset && step !== 'done';
  const stepIndex = step === 'photo' ? 1 : step === 'details' ? 2 : 0;
  const saveLabel = target ? `Ajouter ${qty} au stock` : narrow ? 'Enregistrer' : 'Enregistrer dans ma cave';
  const footer =
    step === 'manual' ? (
      <StepFooter onBack={back} label="Continuer" disabled={!manualValid} onPress={() => setStep('photo')} />
    ) : step === 'photo' ? (
      <StepFooter onBack={back} label={hasPhoto ? 'Continuer' : 'Passer'} onPress={() => setStep('details')} />
    ) : step === 'details' ? (
      <StepFooter onBack={guided ? back : undefined} label={saveLabel} icon="checkmark" disabled={!identity.brand} onPress={save} />
    ) : null;

  return (
    <View style={styles.root}>
      {header}
      {guided && (
        <View style={styles.content}>
          <StepIndicator steps={STEPS} current={stepIndex} />
        </View>
      )}
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: footer ? spacing.xxl : insets.bottom + spacing.xxxl }]}>

        {step === 'pick' && (
          <Stagger key="pick" dir={dir}>
            <T variant="h2" style={{ marginTop: guided ? spacing.sm : spacing.xl }}>Quel cigare ?</T>
            <View style={styles.search}>
              <Ionicons name="search" size={18} color={colors.textFaint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                autoFocus={false}
                placeholder="Marque, ligne, vitole…"
                placeholderTextColor={colors.textFaint}
                selectionColor={colors.gold}
                style={styles.searchInput}
              />
            </View>
            {/* Escape hatch pinned on top: never scroll the whole catalog to type a cigar by hand. */}
            {results.length > 0 && <Pressable
              accessibilityRole="button"
              onPress={() => startManual(query.trim() || undefined)}
              style={({ pressed }) => [styles.manualRow, pressed && { opacity: 0.7 }]}>
              <Ionicons name="create-outline" size={18} color={colors.gold} />
              <Text style={styles.manualText} numberOfLines={1}>{manualLabel}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.gold} style={{ marginLeft: 'auto' }} />
            </Pressable>}
            <View style={{ marginTop: spacing.md }}>
              {results.map((c, idx) => {
                const img = cigarImage(c.id);
                const inCave = owned.get(c.id);
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.brand} ${c.line}${inCave !== undefined ? `, ${inCave} en cave` : ''}`}
                    onPress={() => choose(c)}
                    style={({ pressed }) => [styles.result, idx > 0 && styles.resultBorder, pressed && { opacity: 0.7 }]}>
                    <View style={styles.resultThumb}>
                      {img ? (
                        <Image source={img.src} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
                      ) : (
                        <View style={[styles.shadeDot, { backgroundColor: wrapperColors[c.wrapperShade] }]} />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.resultBrand} numberOfLines={2}>{c.brand}</Text>
                      <T variant="small" numberOfLines={1}>{c.line}</T>
                      {/* Price + stock on their own line: the mono names keep the full row width. */}
                      <View style={styles.resultMeta}>
                        <Text style={styles.resultPrice} numberOfLines={1}>
                          {money(c.priceSingle, c.currency ?? currency)}
                        </Text>
                        {inCave !== undefined && inCave > 0 && (
                          <Text style={styles.ownedText} numberOfLines={1}>· {inCave} en cave</Text>
                        )}
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                  </Pressable>
                );
              })}
              {results.length === 0 && (
                <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
                  <T variant="bodyMuted" style={{ textAlign: 'center' }}>
                    Aucun cigare « {query.trim()} » dans le catalogue.
                  </T>
                  <Button label={manualLabel} icon="add" onPress={() => startManual(query.trim())} />
                </View>
              )}
            </View>
          </Stagger>
        )}

        {step === 'manual' && (
          <Stagger key="manual" dir={dir} style={formStyles.section}>
            <T variant="h2">Identité du cigare</T>
            <Field label="Marque" value={brand} onChangeText={setBrand} placeholder="ex. Cohiba" autoCapitalize="words" />
            <Field label="Ligne" value={line} onChangeText={setLine} placeholder="ex. Siglo VI" autoFocus={!!brand} />
            <Field label="Pays" value={country} onChangeText={setCountry} placeholder="ex. Cuba" autoCapitalize="words" />
            <ChipGroup label="Vitole">
              {VITOLAS.map((v) => (
                <Chip key={v} label={v} selected={vitola === v} onPress={() => setVitola(v)} />
              ))}
            </ChipGroup>
            <ChipGroup label="Cape">
              {SHADES.map((s) => (
                <Chip key={s} label={s} color={wrapperColors[s]} selected={shade === s} onPress={() => setShade(s)} />
              ))}
            </ChipGroup>
            <ChipGroup label="Force">
              {STRENGTHS.map((s) => (
                <Chip key={s} label={s} selected={strength === s} onPress={() => setStrength(s)} />
              ))}
            </ChipGroup>
          </Stagger>
        )}

        {step === 'photo' && (
          <Stagger key={`photo-${catalog?.id ?? 'manual'}`} dir={dir} style={formStyles.section}>
            <View>
              <T variant="h2">Photo du cigare</T>
              <T variant="small" numberOfLines={1}>{identity.brand} · {identity.line}</T>
            </View>
            <PhotoPicker
              source={photoSource}
              badge={!photoUris[0] && catalogImg ? 'Photo du catalogue' : !photoUris[0] && existing?.photoUri ? 'Photo de votre cave' : undefined}
              onCamera={() => replaceMain('camera')}
              onLibrary={() => replaceMain('library')}
              onRemove={photoUris.length ? () => setPhotoUris((current) => current.slice(1)) : undefined}
              hint="Photographiez votre cigare ou sa boîte."
            />
            {photoUris.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoPreviewRow}>
                {photoUris.map((uri, index) => (
                  <View key={uri} style={styles.photoPreview}>
                    <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <View style={styles.photoLabel}>
                      <Text style={styles.photoLabelText}>{index === 0 ? 'Principale' : `Photo ${index + 1}`}</Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Supprimer la photo ${index + 1}`}
                      onPress={() => setPhotoUris((current) => current.filter((_, i) => i !== index))}
                      style={styles.photoRemove}>
                      <Ionicons name="close" size={14} color={colors.text} />
                    </Pressable>
                  </View>
                ))}
                {photoUris.length < MAX_USER_PHOTOS && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ajouter une photo"
                    onPress={() => void addPhotos('library')}
                    style={[styles.photoPreview, styles.photoAdd]}>
                    <Ionicons name="add" size={28} color={colors.gold} />
                  </Pressable>
                )}
              </ScrollView>
            )}
          </Stagger>
        )}

        {step === 'details' && (
          <Stagger key={`details-${catalog?.id ?? 'manual'}`} dir={dir} style={formStyles.section}>
            <Card style={styles.summary}>
              <View style={{ width: 84 }}>
                <CigarThumb shade={identity.wrapperShade} photoUri={photoUris[0] ?? existing?.photoUri} height={64} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                {target && <T variant="caption" numberOfLines={1}>Ajouter au stock de</T>}
                <Text style={styles.resultBrand} numberOfLines={2}>{identity.brand}</Text>
                <T variant="small" numberOfLines={2}>
                  {identity.line} · {identity.vitola}
                </T>
                {existing && <Text style={styles.ownedText}>{stockOf(existing)} en cave</Text>}
              </View>
            </Card>

            {existing && !restock && (
              <View style={styles.dupe}>
                <Ionicons name={target ? 'layers-outline' : 'duplicate-outline'} size={18} color={colors.gold} />
                <Text style={styles.dupeText}>
                  {target ? 'Déjà en cave : ces cigares seront ajoutés au même stock.' : 'Une carte séparée sera créée.'}
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { tap(); setSeparate((v) => !v); }}>
                  <Text style={styles.dupeLink}>{target ? 'Carte séparée' : 'Ajouter au stock'}</Text>
                </Pressable>
              </View>
            )}

            <QuantityField value={qty} onChange={setQty} presets={presets} />
            <PriceField value={price} onChange={setPrice} qty={qty} currency={currency} hint={priceHint} />
            <DateField value={purchasedAt} onChange={setPickedDate} />

            {!target && (
              <>
                <ChipGroup label="Humidor">
                  <Chip label="Aucun" selected={!humidorId} onPress={() => setPickedHumidor(NO_HUMIDOR)} />
                  {humidors.map((h) => (
                    <Chip key={h.id} label={h.name} icon="cube-outline" selected={humidorId === h.id} onPress={() => setPickedHumidor(h.id)} />
                  ))}
                </ChipGroup>

                <MoreToggle open={more || !!notes} onToggle={() => setMore((o) => !o)} label="Notes" />
                {(more || !!notes) && (
                  <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Cave, occasion, cadeau…" />
                )}
              </>
            )}

          </Stagger>
        )}

        {step === 'done' && saved && (
          <Stagger key="done" style={[formStyles.section, styles.done]}>
            <View style={styles.doneIcon}>
              <Ionicons name="checkmark" size={30} color={colors.onGold} />
            </View>
            <T variant="h2" style={{ textAlign: 'center' }}>{saved.restocked ? 'Stock mis à jour' : 'Ajouté à votre cave'}</T>
            <T variant="bodyMuted" style={{ textAlign: 'center' }}>
              +{saved.qty} · {saved.name}
            </T>
            <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md }}>
              <Button label="Ajouter un autre" icon="add" size="lg" onPress={addAnother} />
              <Button
                label="Voir la fiche"
                icon="open-outline"
                variant="secondary"
                onPress={() => router.replace({ pathname: '/item/[id]', params: { id: saved.id } })}
              />
            </View>
          </Stagger>
        )}
      </ScrollView>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.lg, alignSelf: 'flex-start' },
  backText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, height: '100%', color: colors.text, fontFamily: fonts.body, fontSize: 14, outlineWidth: 0 },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  manualText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13, letterSpacing: -0.2, color: colors.gold },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  resultBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  resultPrice: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, flexShrink: 0 },
  resultThumb: {
    width: 56,
    height: 56,
    borderRadius: radius.sm, borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
  },
  shadeDot: { width: 14, height: 14, borderRadius: 7 },
  resultBrand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  resultMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, minWidth: 0 },
  ownedText: { flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  photoPreviewRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  photoPreview: {
    position: 'relative',
    width: 76,
    height: 108,
    overflow: 'hidden',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoAdd: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.goldDeep },
  photoLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 4, backgroundColor: 'rgba(8,6,4,0.72)' },
  photoLabelText: { fontFamily: fonts.semibold, fontSize: 9, color: colors.text, textAlign: 'center' },
  photoRemove: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,6,4,0.78)',
  },
  dupe: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  dupeText: { flex: 1, minWidth: 160, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 19, color: colors.text },
  dupeLink: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.gold },
  done: { alignItems: 'center', paddingTop: spacing.xl, gap: spacing.sm },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
    marginBottom: spacing.sm,
  },
});
