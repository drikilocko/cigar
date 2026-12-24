import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ConsumeSheet } from '@/components/cellar/consume-sheet';
import { openStockIn } from '@/components/cellar/stock-in-sheet';
import { Banner, Button, Card, T, tap } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { findByBarcode, parseCode } from '@/lib/codes';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem } from '@/types';

import { CodeScanner, type CodeScannerHandle } from './code-scanner';
import { NewCodeFlow } from './new-code-flow';

type Hit = { kind: 'item'; item: CollectionItem; code?: string } | { kind: 'unknown'; code: string; snapshot: string | null } | { kind: 'missing' };

/**
 * Barcode / QR mode: live camera, instant match against the cave, then one tap to smoke,
 * restock or open. An unknown box barcode is linked once to a cave cigar; next scans are instant.
 */
export function CodeMode() {
  const items = useStore((s) => s.items);
  const humidors = useStore((s) => s.humidors);
  const [hit, setHit] = useState<Hit | null>(null);
  const [manual, setManual] = useState('');
  const [smoke, setSmoke] = useState<CollectionItem | null>(null);
  const [blocked, setBlocked] = useState(false);

  const scanner = useRef<CodeScannerHandle>(null);

  const handle = async (raw: string) => {
    tap();
    const p = parseCode(raw);
    if (p.kind === 'humidor') {
      if (humidors.some((h) => h.id === p.id)) router.push({ pathname: '/humidor/[id]', params: { id: p.id } });
      else setHit({ kind: 'missing' });
      return;
    }
    if (p.kind === 'item') {
      const item = items.find((i) => i.id === p.id);
      setHit(item ? { kind: 'item', item } : { kind: 'missing' });
      return;
    }
    const item = findByBarcode(items, p.value);
    if (item) return setHit({ kind: 'item', item, code: p.value });
    // Grab the frame now (the box is still in view): the AI reads the name printed near the barcode.
    const snapshot = await scanner.current?.snapshot().catch(() => null) ?? null;
    setHit({ kind: 'unknown', code: p.value, snapshot });
  };

  const openItem = useCallback((item: CollectionItem) => setHit({ kind: 'item', item }), []);

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={styles.frame}>
        <CodeScanner ref={scanner} onCode={handle} paused={!!hit || !!smoke} onBlocked={setBlocked} />
        {!blocked && <View pointerEvents="none" style={styles.reticle} />}
        {!hit && !blocked && (
          <View pointerEvents="none" style={styles.hint}>
            <Text style={styles.hintText}>Visez le code-barres de la boîte ou un QR Sea Cave</Text>
          </View>
        )}
      </View>

      {!hit && (
        <View style={styles.manual}>
          <TextInput
            value={manual}
            onChangeText={setManual}
            placeholder="Ou saisissez le code"
            placeholderTextColor={colors.textFaint}
            keyboardType="number-pad"
            returnKeyType="search"
            onSubmitEditing={() => manual.trim() && handle(manual)}
            style={styles.input}
          />
          <Button label="OK" onPress={() => manual.trim() && handle(manual)} disabled={!manual.trim()} />
        </View>
      )}

      {hit && (
        <Stagger key={hit.kind === 'item' ? hit.item.id : hit.kind === 'unknown' ? hit.code : 'missing'} style={{ gap: spacing.md }}>
          {hit.kind === 'item' && <ItemHit item={hit.item} onSmoke={setSmoke} />}
          {hit.kind === 'unknown' && (
            <NewCodeFlow
              code={hit.code}
              snapshot={hit.snapshot}
              onSmoke={setSmoke}
              onOpenItem={openItem}
              onRestart={() => setHit(null)}
            />
          )}
          {hit.kind === 'missing' && <Banner icon="help-circle" tone="warning" text="Ce QR code vient d’une autre cave ou d’un cigare supprimé." />}
          <Button label="Scanner un autre code" icon="scan" variant="ghost" onPress={() => setHit(null)} />
        </Stagger>
      )}

      <ConsumeSheet item={smoke} onClose={() => setSmoke(null)} />
    </View>
  );
}

function ItemHit({ item, onSmoke }: { item: CollectionItem; onSmoke: (i: CollectionItem) => void }) {
  const live = useStore((s) => s.items.find((i) => i.id === item.id)) ?? item;
  const stock = stockOf(live);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs }}>
        <Ionicons name="checkmark-circle" size={18} color={colors.success} />
        <T variant="caption">Reconnu dans votre cave</T>
      </View>
      <T variant="h2">{live.brand} {live.line}</T>
      <T variant="bodyMuted" style={{ marginBottom: spacing.lg }}>
        {live.vitola} · {stock > 0 ? `${stock} en stock` : 'Épuisé'}
      </T>
      <View style={{ gap: spacing.sm }}>
        {stock > 0 && <Button label="Fumer" icon="flame" size="lg" onPress={() => onSmoke(live)} />}
        <View style={styles.row}>
          <View style={styles.half}>
            <Button label="Restocker" icon="add-circle" variant={stock > 0 ? 'secondary' : 'primary'} onPress={() => openStockIn({ item: live })} />
          </View>
          <View style={styles.half}>
            <Button label="Voir la fiche" icon="document-text" variant="secondary" onPress={() => router.push({ pathname: '/item/[id]', params: { id: live.id } })} />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  frame: { height: 300, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#000' },
  reticle: {
    position: 'absolute', left: '12%', right: '12%', top: '30%', bottom: '30%',
    borderRadius: 18, borderCurve: 'continuous', borderWidth: 2, borderColor: 'rgba(230,186,108,0.9)',
  },
  hint: { position: 'absolute', left: 0, right: 0, bottom: spacing.md, alignItems: 'center' },
  hintText: { fontFamily: fonts.medium, fontSize: 12.5, color: '#fff', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  manual: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1, minWidth: 0, height: 48, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface, color: colors.text, fontFamily: fonts.medium, fontSize: 16,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { flexGrow: 1, flexBasis: 150, minWidth: 0 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pickName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  pickMeta: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
