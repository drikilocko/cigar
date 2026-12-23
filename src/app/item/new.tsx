import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipGroup, Field, SheetHeader, Stepper, formStyles, notify, parseNum, pickPhoto, todayISO } from '@/components/cellar/form';
import { Button, Card, Chip, CigarThumb, T, tap } from '@/components/ui';
import { CATALOG, catalogById } from '@/data/catalog';
import { money, shortDate } from '@/lib/format';
import { uid } from '@/lib/id';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import { STRENGTHS, type CatalogCigar, type Strength, type Vitola, type WrapperShade } from '@/types';

const VITOLAS: Vitola[] = [
  'Robusto', 'Corona', 'Petit Corona', 'Churchill', 'Toro', 'Lancero',
  'Torpedo', 'Belicoso', 'Perfecto', 'Gordo', 'Lonsdale', 'Panatela',
];
const SHADES = Object.keys(wrapperColors) as WrapperShade[];

type Step = 'pick' | 'manual' | 'details';

export default function NewItem() {
  // Prefill from the AI scan: either a catalog match or the recognised identity.
  const params = useLocalSearchParams<{
    catalogId?: string; brand?: string; line?: string; vitola?: string; country?: string;
    shade?: string; strength?: string; price?: string; humidorId?: string;
  }>();
  const insets = useSafeAreaInsets();
  // The sheet header keeps ~96 px on each side for Annuler / Enregistrer: short titles on small phones.
  const narrow = useWindowDimensions().width < 400;
  const humidors = useStore((s) => s.humidors);
  const currency = useStore((s) => s.settings.currency);
  const addItem = useStore((s) => s.addItem);

  const preset = catalogById(params.catalogId);
  const scanned = !preset && !!params.brand;
  const [step, setStep] = useState<Step>(preset ? 'details' : scanned ? 'manual' : 'pick');
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState<CatalogCigar | undefined>(preset);

  // manual identity
  const [brand, setBrand] = useState(params.brand ?? '');
  const [line, setLine] = useState(params.line ?? '');
  const [vitola, setVitola] = useState<Vitola>(VITOLAS.includes(params.vitola as Vitola) ? (params.vitola as Vitola) : 'Robusto');
  const [country, setCountry] = useState(params.country ?? '');
  const [shade, setShade] = useState<WrapperShade>(SHADES.includes(params.shade as WrapperShade) ? (params.shade as WrapperShade) : 'Colorado');
  const [strength, setStrength] = useState<Strength>(STRENGTHS.includes(params.strength as Strength) ? (params.strength as Strength) : 'Moyenne');

  // purchase details
  const [qty, setQty] = useState(5);
  const [price, setPrice] = useState(preset ? String(preset.priceSingle) : (params.price ?? ''));
  const [humidorId, setHumidorId] = useState<string | undefined>(
    humidors.some((h) => h.id === params.humidorId) ? params.humidorId : humidors[0]?.id,
  );
  const [photoUri, setPhotoUri] = useState<string>();
  const [notes, setNotes] = useState('');
  const purchasedAt = useMemo(() => todayISO(), []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG;
    return CATALOG.filter((c) => `${c.brand} ${c.line} ${c.vitola} ${c.country}`.toLowerCase().includes(q));
  }, [query]);

  const choose = (c: CatalogCigar) => {
    tap();
    setCatalog(c);
    setPrice(String(c.priceSingle));
    setStep('details');
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/cellar'));

  const identity = catalog
    ? { brand: catalog.brand, line: catalog.line, vitola: catalog.vitola, country: catalog.country, wrapperShade: catalog.wrapperShade, strength: catalog.strength }
    : { brand: brand.trim(), line: line.trim(), vitola, country: country.trim() || 'Inconnu', wrapperShade: shade, strength };

  const manualValid = brand.trim().length > 0 && line.trim().length > 0;

  const save = () => {
    if (!identity.brand) {
      notify('Information manquante', 'Indiquez au moins la marque du cigare.');
      return;
    }
    const p = parseNum(price);
    const now = todayISO();
    const id = addItem({
      ...identity,
      catalogId: catalog?.id,
      humidorId,
      photoUri,
      notes: notes.trim() || undefined,
      restingSince: now,
      lots: [{ id: uid(), quantity: qty, pricePaid: Number.isFinite(p) ? p : 0, purchasedAt }],
    });
    router.replace({ pathname: '/item/[id]', params: { id } });
  };

  const back = () => {
    if (step === 'details' && !preset) setStep(catalog ? 'pick' : 'manual');
    else if (step === 'manual') setStep('pick');
    else close();
  };

  const header = (
    <SheetHeader
      title={
        narrow
          ? step === 'pick' ? 'Ajouter' : step === 'manual' ? 'Identité' : 'Stock'
          : step === 'pick' ? 'Ajouter à ma cave' : step === 'manual' ? 'Saisie manuelle' : 'Ajout au stock'
      }
      onCancel={close}
      onSave={step === 'details' ? save : undefined}
      canSave={!!identity.brand}
    />
  );

  return (
    <View style={styles.root}>
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        {step !== 'pick' && !(step === 'details' && preset) && (
          <Pressable onPress={back} style={styles.backLink} hitSlop={8} accessibilityRole="button">
            <Ionicons name="chevron-back" size={16} color={colors.gold} />
            <Text style={styles.backText}>{step === 'manual' ? 'Retour au catalogue' : 'Changer de cigare'}</Text>
          </Pressable>
        )}

        {step === 'pick' && (
          <>
            <T variant="caption" style={{ marginTop: spacing.lg }}>Étape 1 sur 2</T>
            <T variant="h2" style={{ marginTop: 4 }}>Quel cigare ?</T>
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
            <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
              {results.map((c) => (
                <Pressable key={c.id} onPress={() => choose(c)} style={({ pressed }) => [styles.result, pressed && { opacity: 0.7 }]}>
                  <View style={[styles.shadeDot, { backgroundColor: wrapperColors[c.wrapperShade] }]} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.resultBrand} numberOfLines={2}>{c.brand}</Text>
                    <T variant="small" numberOfLines={2}>
                      {c.line} · {c.vitola}
                    </T>
                  </View>
                  <T variant="small" numberOfLines={1} style={{ color: colors.gold, flexShrink: 0 }}>{money(c.priceSingle, currency)}</T>
                  <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              ))}
              {results.length === 0 && (
                <T variant="bodyMuted" style={{ textAlign: 'center', paddingVertical: spacing.lg }}>
                  Aucun cigare trouvé dans le catalogue.
                </T>
              )}
            </View>
            <Card style={styles.manualCard} onPress={() => { setCatalog(undefined); setStep('manual'); }}>
              <Ionicons name="create-outline" size={22} color={colors.gold} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="label">Saisie manuelle</T>
                <T variant="small">Votre cigare n’est pas dans la liste ?</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.gold} />
            </Card>
          </>
        )}

        {step === 'manual' && (
          <View style={formStyles.section}>
            <T variant="h2">Identité du cigare</T>
            <Field label="Marque" value={brand} onChangeText={setBrand} placeholder="ex. Cohiba" autoCapitalize="words" />
            <Field label="Ligne" value={line} onChangeText={setLine} placeholder="ex. Siglo VI" />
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
            <Button label="Continuer" icon="arrow-forward" size="lg" disabled={!manualValid} onPress={() => setStep('details')} />
          </View>
        )}

        {step === 'details' && (
          <View style={formStyles.section}>
            <Card style={styles.summary}>
              <View style={{ width: 84 }}>
                <CigarThumb shade={identity.wrapperShade} photoUri={photoUri} height={64} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.resultBrand} numberOfLines={2}>{identity.brand}</Text>
                <T variant="small" numberOfLines={2}>
                  {identity.line} · {identity.vitola}
                </T>
              </View>
            </Card>

            <View style={{ gap: spacing.sm }}>
              <T variant="caption">Quantité</T>
              <Stepper value={qty} onChange={setQty} />
            </View>

            <View style={[formStyles.row, { alignItems: 'flex-end' }]}>
              <Field label={narrow ? `Prix (${currency})` : `Prix / pièce (${currency}, facultatif)`} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0" />
              <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <T variant="caption" numberOfLines={1}>{narrow ? 'Ajouté le' : 'Date d’ajout'}</T>
                <View style={styles.readonly}>
                  <Ionicons name="calendar-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.readonlyText, narrow && { fontSize: 14 }]} numberOfLines={1}>{shortDate(purchasedAt)}</Text>
                </View>
              </View>
            </View>
            {Number.isFinite(parseNum(price)) && qty > 0 && (
              <T variant="small">Total : {money(parseNum(price) * qty, currency)}</T>
            )}

            <ChipGroup label="Humidor">
              <Chip label="Aucun" selected={!humidorId} onPress={() => setHumidorId(undefined)} />
              {humidors.map((h) => (
                <Chip key={h.id} label={h.name} icon="cube-outline" selected={humidorId === h.id} onPress={() => setHumidorId(h.id)} />
              ))}
            </ChipGroup>

            <View style={{ gap: spacing.sm }}>
              <T variant="caption">Photo (facultatif)</T>
              <Button
                label={photoUri ? 'Changer la photo' : 'Ajouter une photo'}
                icon="camera-outline"
                variant="secondary"
                onPress={async () => {
                  const uri = await pickPhoto();
                  if (uri) setPhotoUri(uri);
                }}
              />
            </View>

            <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Cave, occasion, cadeau…" />

            <Button label="Enregistrer dans ma cave" icon="checkmark" size="lg" onPress={save} disabled={!identity.brand} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.lg, alignSelf: 'flex-start' },
  backText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.gold },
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
  searchInput: { flex: 1, height: '100%', color: colors.text, fontFamily: fonts.body, fontSize: 15 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  shadeDot: { width: 14, height: 14, borderRadius: 7 },
  resultBrand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  manualCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg, borderColor: colors.goldDeep, borderStyle: 'dashed' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  readonly: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.bgElevated,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  readonlyText: { flexShrink: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 15, color: colors.textMuted },
});
