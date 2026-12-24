import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { StepIndicator } from '@/components/cellar/create-steps';
import { Stepper } from '@/components/cellar/form';
import { Button, Card, Chip, T } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { money } from '@/lib/format';
import { scanCigar, scanPrice, type ScanResult } from '@/lib/scan';
import { findCigarImage, type WebImage } from '@/lib/web-image';
import { PriceBlock } from './price-block';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import { VITOLAS, type CollectionItem, type Vitola } from '@/types';

type Step = 'search' | 'propose' | 'add' | 'done' | 'link';
const STEPS = ['Recherche', 'Proposition', 'Ajout', 'Fumer'];
const stepIndex: Record<Step, number> = { search: 0, link: 1, propose: 1, add: 2, done: 3 };

/**
 * Unknown barcode, step by step: the AI reads the box label (+ product database) → proposes the
 * cigar → add it with the code linked → smoke it right away. « Ce n'est pas ça » → link by hand.
 */
export function NewCodeFlow({
  code,
  snapshot,
  onSmoke,
  onOpenItem,
  onRestart,
}: {
  code: string;
  snapshot: string | null;
  onSmoke: (i: CollectionItem) => void;
  onOpenItem: (i: CollectionItem) => void;
  onRestart: () => void;
}) {
  const items = useStore((s) => s.items);
  const currency = useStore((s) => s.settings.currency);
  const [step, setStep] = useState<Step>('search');
  const [r, setR] = useState<ScanResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const ctrl = new AbortController();
    scanCigar(snapshot ?? '', ctrl.signal, code).then((res) => {
      if (ctrl.signal.aborted) return;
      if (res.ok && res.result.identified && res.result.brand) {
        // Already in the cave (same catalogue cigar): link the code and open it, no duplicate.
        const owned = res.result.catalogId ? useStore.getState().items.find((i) => i.catalogId === res.result.catalogId) : undefined;
        if (owned) {
          useStore.getState().updateItem(owned.id, { barcode: code });
          onOpenItem({ ...owned, barcode: code });
          return;
        }
        setR(res.result);
        setStep('propose');
      } else {
        setFailed(true);
        setStep('link');
      }
    });
    return () => ctrl.abort();
  }, [code, snapshot, onOpenItem]);

  const cat = r?.catalogId ? catalogById(r.catalogId) : undefined;
  const name = cat ? `${cat.brand} ${cat.line}` : r ? `${r.brand} ${r.line}`.trim() : '';
  const price = r ? scanPrice(r, cat, currency) : { unit: 0, box: 0, count: 0 };
  const unit = price.unit;
  const img = cigarImage(cat?.id);
  // No catalogue photo: the box photo taken at scan time becomes the cigar's picture.
  const shot = snapshot ? `data:image/jpeg;base64,${snapshot}` : undefined;
  const [web, setWeb] = useState<WebImage | null>(null);
  useEffect(() => {
    if (!r || img) return;
    let alive = true;
    findCigarImage(r.brand, r.line).then((w) => alive && setWeb(w));
    return () => {
      alive = false;
    };
  }, [r, img]);
  // Picture priority: catalogue (licensed) → Wikimedia Commons (licensed) → the box photo.
  const pic = img ? img.src : web ? { uri: web.url } : shot ? { uri: shot } : undefined;

  const add = () => {
    if (!r) return;
    const vitola: Vitola = cat?.vitola ?? (VITOLAS.includes(r.vitola as Vitola) ? (r.vitola as Vitola) : 'Robusto');
    const res = useStore.getState().stockIn({
      newItem: {
        catalogId: cat?.id,
        barcode: code,
        brand: cat?.brand ?? r.brand,
        line: cat?.line ?? r.line,
        vitola,
        country: cat?.country ?? r.country,
        wrapperShade: cat?.wrapperShade ?? r.wrapperShade,
        strength: cat?.strength ?? r.strength,
        photoUri: img ? undefined : web?.url ?? shot,
      },
      quantity: qty,
      reason: 'bought',
      unitPrice: unit,
    });
    if (!res) return;
    setAdded(res.itemId);
    setStep('done');
  };

  const addedItem = added ? items.find((i) => i.id === added) : undefined;

  return (
    <Card>
      <StepIndicator steps={STEPS} current={stepIndex[step]} />
      <Stagger key={step} style={{ gap: spacing.md }}>
        {step === 'search' && (
          <View style={styles.searchRow}>
            <ActivityIndicator color={colors.gold} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="h3">Recherche du cigare…</T>
              <T variant="bodyMuted">Lecture de l’étiquette et du code {code}</T>
            </View>
          </View>
        )}

        {step === 'propose' && r && (
          <>
            <T variant="caption">Pas encore dans votre cave</T>
            <View style={styles.propose}>
              {pic ? <Image source={pic} style={styles.thumb} contentFit="cover" transition={0} /> : <View style={[styles.thumb, styles.thumbEmpty]}><Ionicons name="leaf-outline" size={22} color={colors.gold} /></View>}
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <T variant="h2" numberOfLines={2}>{name}</T>
                <View style={styles.chips}>
                  <Chip label={cat?.vitola ?? r.vitola} />
                  <Chip label={`${Math.max(0, Math.min(100, r.confidence))} %`} icon="sparkles" selected={r.confidence >= 70} />
                </View>
              </View>
            </View>
            <PriceBlock {...price} currency={currency} estimate={!cat} />
            {!!r.description && <T variant="bodyMuted" numberOfLines={3}>{r.description}</T>}
            <Button label="Oui, l’ajouter à ma cave" icon="add-circle" size="lg" onPress={() => setStep('add')} />
            <Button label="Ce n’est pas ça" variant="ghost" onPress={() => setStep('link')} />
          </>
        )}

        {step === 'add' && r && (
          <>
            <T variant="h3">Combien en ajoutez-vous ?</T>
            <T variant="bodyMuted" numberOfLines={1}>{name}</T>
            <View style={styles.qtyRow}>
              <Stepper value={qty} onChange={setQty} min={1} max={200} label="Quantité" />
              {unit > 0 && <Text style={styles.total}>{`${cat ? '' : '≈ '}${money(unit * qty, currency)}`}</Text>}
            </View>
            {price.count > 1 && qty !== price.count && (
              <Button label={`Boîte entière (${price.count})`} icon="cube-outline" variant="secondary" onPress={() => setQty(price.count)} />
            )}
            <Button label={`Ajouter ${qty} à ma cave`} icon="checkmark" size="lg" onPress={add} />
            <Button label="Retour" variant="ghost" onPress={() => setStep('propose')} />
          </>
        )}

        {step === 'done' && addedItem && (
          <>
            <View style={styles.searchRow}>
              <Ionicons name="checkmark-circle" size={28} color={colors.success} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="h3">{qty} ajouté{qty > 1 ? 's' : ''} à votre cave</T>
                <T variant="bodyMuted" numberOfLines={1}>{name} · code enregistré</T>
              </View>
            </View>
            <Button label="Fumer maintenant" icon="flame" size="lg" onPress={() => onSmoke(addedItem)} />
            <View style={styles.row}>
              <View style={styles.half}>
                <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => router.push({ pathname: '/item/[id]', params: { id: addedItem.id } })} />
              </View>
              <View style={styles.half}>
                <Button label="Scanner un autre" icon="scan" variant="secondary" onPress={onRestart} />
              </View>
            </View>
          </>
        )}

        {step === 'link' && <LinkStep code={code} failed={failed} items={items} onLinked={onOpenItem} />}
      </Stagger>
    </Card>
  );
}

function LinkStep({ code, failed, items, onLinked }: { code: string; failed: boolean; items: CollectionItem[]; onLinked: (i: CollectionItem) => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((i) => !s || `${i.brand} ${i.line}`.toLowerCase().includes(s)).slice(0, 8);
  }, [items, q]);
  const link = (i: CollectionItem) => {
    useStore.getState().updateItem(i.id, { barcode: code });
    onLinked({ ...i, barcode: code });
  };
  return (
    <>
      <T variant="caption">Code {code}</T>
      <T variant="h3">{failed ? 'Cigare non reconnu. À quel cigare correspond ce code ?' : 'À quel cigare correspond ce code ?'}</T>
      <T variant="bodyMuted">Associez-le une fois : les prochains scans le reconnaîtront tout de suite.</T>
      {items.length > 6 && (
        <TextInput value={q} onChangeText={setQ} placeholder="Chercher dans ma cave" placeholderTextColor={colors.textFaint} style={styles.input} />
      )}
      {list.map((i) => (
        <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={`Associer à ${i.brand} ${i.line}`} onPress={() => link(i)} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.pickName} numberOfLines={1}>{i.brand} {i.line}</Text>
            <Text style={styles.pickMeta} numberOfLines={1}>{i.vitola} · {stockOf(i)} en stock</Text>
          </View>
          <Ionicons name="link-outline" size={18} color={colors.gold} />
        </Pressable>
      ))}
      <Button label="Nouveau cigare" icon="add-circle" variant="secondary" onPress={() => router.push({ pathname: '/item/new', params: { barcode: code } })} />
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  propose: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 72, height: 96, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  total: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { flexGrow: 1, flexBasis: 150, minWidth: 0 },
  input: { height: 48, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surface, color: colors.text, fontFamily: fonts.medium, fontSize: 16 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pickName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  pickMeta: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
