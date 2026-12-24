import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ChipGroup, Field, SheetHeader, formStyles, parseNum } from '@/components/cellar/form';
import { PhotoPicker, StepFooter, StepIndicator } from '@/components/cellar/create-steps';
import { Chip, T } from '@/components/ui';
import { Stagger } from '@/components/ui/stagger';
import { getPhotos, type PhotoSource } from '@/lib/photos';
import { useStore } from '@/store';
import { colors, spacing } from '@/theme';
import type { Humidor } from '@/types';

const HUMIDOR_KINDS: Humidor['kind'][] = ['Bureau', 'Armoire', 'Tupperdor', 'Cave', 'Voyage'];
const STEPS = ['Photo', 'Infos', 'Climat'];

/** Create (or, with ?editId=…, edit) a humidor in 3 steps: photo (optional) · infos · climate. */
export default function NewHumidor() {
  const addHumidor = useStore((s) => s.addHumidor);
  const updateHumidor = useStore((s) => s.updateHumidor);
  const updateItem = useStore((s) => s.updateItem);
  // Opened from a cigar's "Nouvel humidor" chip: put that cigar inside and go back to it.
  const { assignItemId, editId } = useLocalSearchParams<{ assignItemId?: string; editId?: string }>();
  const assignItem = useStore((s) => (assignItemId ? s.items.find((i) => i.id === assignItemId) : undefined));
  const editing = useStore((s) => (editId ? s.humidors.find((h) => h.id === editId) : undefined));
  const count = useStore((s) => s.humidors.length);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(0);
  const [photo, setPhoto] = useState<string | undefined>(editing?.photoUri);
  const [name, setName] = useState(editing?.name ?? (count === 0 ? 'Mon humidor' : ''));
  const [kind, setKind] = useState<Humidor['kind']>(editing?.kind ?? 'Bureau');
  const [capacity, setCapacity] = useState(String(editing?.capacity ?? 50));
  const [hMin, setHMin] = useState(String(editing?.targetHumidityMin ?? 65));
  const [hMax, setHMax] = useState(String(editing?.targetHumidityMax ?? 70));
  const [tMin, setTMin] = useState(String(editing?.targetTempMin ?? 16));
  const [tMax, setTMax] = useState(String(editing?.targetTempMax ?? 21));

  const cap = parseNum(capacity);
  const [a, b, c, d] = [hMin, hMax, tMin, tMax].map(parseNum);
  const infoValid = name.trim().length > 0 && Number.isFinite(cap) && cap > 0;
  const rangeError =
    [a, b, c, d].some((n) => !Number.isFinite(n))
      ? 'Tous les champs numériques sont requis.'
      : a >= b
        ? 'L’humidité min doit être inférieure au max.'
        : c >= d
          ? 'La température min doit être inférieure au max.'
          : undefined;
  const valid = infoValid && !rangeError;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/humidor'));
  const go = (next: number) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
  };

  // Web: getPhotos is called synchronously inside the tap (pickers only open there).
  const pick = (source: PhotoSource) => {
    void getPhotos(source, 1).then((uris) => {
      if (uris[0]) setPhoto(uris[0]);
    });
  };

  const save = () => {
    if (!valid) return;
    const data = {
      name: name.trim(),
      kind,
      capacity: Math.round(cap),
      targetHumidityMin: a,
      targetHumidityMax: b,
      targetTempMin: c,
      targetTempMax: d,
      photoUri: photo,
    };
    if (editing) {
      updateHumidor(editing.id, data);
      close();
      return;
    }
    const id = addHumidor(data);
    if (assignItem) {
      updateItem(assignItem.id, { humidorId: id });
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/item/[id]', params: { id: assignItem.id } });
      return;
    }
    router.replace({ pathname: '/humidor/[id]', params: { id } });
  };

  const footer =
    step === 0 ? (
      <StepFooter label={photo ? 'Continuer' : 'Continuer sans photo'} onPress={() => go(1)} />
    ) : step === 1 ? (
      <StepFooter onBack={() => go(0)} label="Continuer" disabled={!infoValid} onPress={() => go(2)} />
    ) : (
      <StepFooter
        onBack={() => go(1)}
        label={editing ? 'Enregistrer' : assignItem ? `Créer et y ranger ${assignItem.brand}` : 'Créer l’humidor'}
        icon="checkmark"
        disabled={!valid}
        onPress={save}
      />
    );

  return (
    <View style={styles.root}>
      <SheetHeader
        title={editing ? 'Modifier l’humidor' : 'Nouvel humidor'}
        onCancel={close}
        onSave={editing && valid ? save : undefined}
      />
      <View style={styles.content}>
        <StepIndicator steps={STEPS} current={step} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xxl }]}>
        {step === 0 && (
          <Stagger key="photo" dir={dir} style={formStyles.section}>
            <T variant="h2">Photo de l’humidor</T>
            <PhotoPicker
              source={photo ? { uri: photo } : undefined}
              onCamera={() => pick('camera')}
              onLibrary={() => pick('library')}
              onRemove={photo ? () => setPhoto(undefined) : undefined}
              hint="Photographiez votre humidor pour le reconnaître d’un coup d’œil."
            />
          </Stagger>
        )}
        {step === 1 && (
          <Stagger key="infos" dir={dir} style={formStyles.section}>
            <T variant="h2">Informations</T>
            <Field
              label="Nom"
              value={name}
              onChangeText={setName}
              placeholder="ex. Humidor du salon"
              autoCapitalize="sentences"
              returnKeyType="next"
              onSubmitEditing={() => infoValid && go(2)}
            />
            <ChipGroup label="Type">
              {HUMIDOR_KINDS.map((k) => (
                <Chip key={k} label={k} selected={kind === k} onPress={() => setKind(k)} />
              ))}
            </ChipGroup>
            <Field label="Capacité (cigares)" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
          </Stagger>
        )}
        {step === 2 && (
          <Stagger key="climat" dir={dir} style={formStyles.section}>
            <T variant="h2">Climat cible</T>
            <T variant="bodyMuted">65–70 % et 16–21 °C conviennent à la plupart des cigares.</T>
            <View style={formStyles.row}>
              <Field label="Humidité min (%)" value={hMin} onChangeText={setHMin} keyboardType="decimal-pad" />
              <Field label="Humidité max (%)" value={hMax} onChangeText={setHMax} keyboardType="decimal-pad" />
            </View>
            <View style={formStyles.row}>
              <Field label="Temp. min (°C)" value={tMin} onChangeText={setTMin} keyboardType="decimal-pad" />
              <Field label="Temp. max (°C)" value={tMax} onChangeText={setTMax} keyboardType="decimal-pad" />
            </View>
            {!!rangeError && <T variant="small" style={{ color: colors.ember }}>{rangeError}</T>}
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
});
