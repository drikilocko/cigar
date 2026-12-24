import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChipGroup, Field, SheetHeader, formStyles, parseNum } from '@/components/cellar/form';
import { Button, Chip, T } from '@/components/ui';
import { MoreToggle } from '@/components/more-toggle';
import { Stagger } from '@/components/ui/stagger';
import { useStore } from '@/store';
import { colors, spacing } from '@/theme';
import type { Humidor } from '@/types';

const HUMIDOR_KINDS: Humidor['kind'][] = ['Bureau', 'Armoire', 'Tupperdor', 'Cave', 'Voyage'];

export default function NewHumidor() {
  const insets = useSafeAreaInsets();
  const addHumidor = useStore((s) => s.addHumidor);
  const updateItem = useStore((s) => s.updateItem);
  // Opened from a cigar's "Nouvel humidor" chip: put that cigar inside and go back to it.
  const { assignItemId } = useLocalSearchParams<{ assignItemId?: string }>();
  const assignItem = useStore((s) => (assignItemId ? s.items.find((i) => i.id === assignItemId) : undefined));
  const count = useStore((s) => s.humidors.length);
  const [name, setName] = useState(count === 0 ? 'Mon humidor' : '');
  const [kind, setKind] = useState<Humidor['kind']>('Bureau');
  const [capacity, setCapacity] = useState('50');
  const [hMin, setHMin] = useState('65');
  const [hMax, setHMax] = useState('70');
  const [tMin, setTMin] = useState('16');
  const [tMax, setTMax] = useState('21');
  const [more, setMore] = useState(false);

  const nums = [capacity, hMin, hMax, tMin, tMax].map(parseNum);
  const [cap, a, b, c, d] = nums;
  const rangeError =
    nums.some((n) => !Number.isFinite(n))
      ? 'Tous les champs numériques sont requis.'
      : a >= b
        ? 'L’humidité min doit être inférieure au max.'
        : c >= d
          ? 'La température min doit être inférieure au max.'
          : undefined;
  const valid = name.trim().length > 0 && !rangeError && cap > 0;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/humidor'));

  const save = () => {
    if (!valid) return;
    const id = addHumidor({
      name: name.trim(),
      kind,
      capacity: Math.round(cap),
      targetHumidityMin: a,
      targetHumidityMax: b,
      targetTempMin: c,
      targetTempMax: d,
    });
    if (assignItem) {
      updateItem(assignItem.id, { humidorId: id });
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/item/[id]', params: { id: assignItem.id } });
      return;
    }
    router.replace({ pathname: '/humidor/[id]', params: { id } });
  };

  return (
    <View style={styles.root}>
      <SheetHeader title="Nouvel humidor" onCancel={close} onSave={save} canSave={valid} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        <Stagger style={formStyles.section}>
          <Field
            label="Nom"
            value={name}
            onChangeText={setName}
            placeholder="ex. Humidor du salon"
            autoCapitalize="sentences"
            autoFocus={count > 0}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <ChipGroup label="Type">
            {HUMIDOR_KINDS.map((k) => (
              <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />
            ))}
          </ChipGroup>
          {/* Defaults (capacity, 65–70 %, 16–21 °C) suit most cigars: only shown on demand. */}
          <MoreToggle open={more} onToggle={() => setMore((o) => !o)} label="Capacité et plage cible" />
          {more && (
            <Stagger style={{ gap: spacing.lg }}>
          <Field label="Capacité (cigares)" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
          <View style={formStyles.row}>
            <Field label="Humidité min (%)" value={hMin} onChangeText={setHMin} keyboardType="decimal-pad" />
            <Field label="Humidité max (%)" value={hMax} onChangeText={setHMax} keyboardType="decimal-pad" />
          </View>
          <View style={formStyles.row}>
            <Field label="Temp. min (°C)" value={tMin} onChangeText={setTMin} keyboardType="decimal-pad" />
            <Field label="Temp. max (°C)" value={tMax} onChangeText={setTMax} keyboardType="decimal-pad" />
          </View>
            </Stagger>
          )}
          {!!rangeError && <T variant="small" style={{ color: colors.ember }}>{rangeError}</T>}
          <Button
            label={assignItem ? `Créer et y ranger ${assignItem.brand}` : 'Créer l’humidor'}
            icon="checkmark"
            size="lg"
            disabled={!valid}
            onPress={save}
          />
        </Stagger>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, width: '100%', maxWidth: 720, alignSelf: 'center' },
});
