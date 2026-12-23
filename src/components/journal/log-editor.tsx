import { useState } from 'react';
import { View } from 'react-native';

import { Field, ChipGroup, formStyles } from '@/components/cellar/form';
import { Button, Card, Chip, Stars, T } from '@/components/ui';
import { getCurrentPlace } from '@/lib/location';
import { useStore } from '@/store';
import { spacing } from '@/theme';
import { FLAVORS, type Flavor, type GeoPlace, type SmokeLog, type SubRatings } from '@/types';

import { DURATIONS, PAIRINGS, SUB_RATINGS, durationLabel } from './meta';

/** Inline editor for an existing smoking session (Update of the CRUD). */
export function LogEditor({ log, onDone }: { log: SmokeLog; onDone: () => void }) {
  const updateLog = useStore((s) => s.updateLog);
  const [name, setName] = useState(log.cigarName);
  const [ratings, setRatings] = useState<SubRatings>(log.ratings);
  const [overall, setOverall] = useState(log.overall);
  const [duration, setDuration] = useState<number | undefined>(log.durationMin);
  const [flavors, setFlavors] = useState<Flavor[]>(log.flavors);
  const [pairing, setPairing] = useState<string | undefined>(log.pairing);
  const [notes, setNotes] = useState(log.notes ?? '');
  const [location, setLocation] = useState<GeoPlace | undefined>(log.location);
  const [locating, setLocating] = useState(false);

  const toggleFlavor = (f: Flavor) =>
    setFlavors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

  const relocate = async () => {
    setLocating(true);
    const p = await getCurrentPlace();
    if (p) setLocation(p);
    setLocating(false);
  };

  const save = () => {
    updateLog(log.id, {
      cigarName: name.trim() || log.cigarName,
      ratings,
      overall,
      durationMin: duration,
      flavors,
      pairing,
      notes: notes.trim() || undefined,
      location,
    });
    onDone();
  };

  return (
    <Card style={{ gap: spacing.lg, marginBottom: spacing.lg }}>
      <T variant="h3">Modifier la dégustation</T>
      <Field label="Cigare" value={name} onChangeText={setName} />

      <View style={{ gap: spacing.sm }}>
        <T variant="caption">Note globale</T>
        <Stars value={overall} onChange={setOverall} size={30} />
      </View>

      {SUB_RATINGS.map((r) => (
        <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <T variant="label" style={{ flexShrink: 1, minWidth: 0 }}>{r.label}</T>
          <Stars value={ratings[r.key]} onChange={(v) => setRatings((cur) => ({ ...cur, [r.key]: v }))} size={22} />
        </View>
      ))}

      <ChipGroup label="Durée">
        {DURATIONS.map((d) => (
          <Chip key={d} label={durationLabel(d)} selected={duration === d} onPress={() => setDuration(duration === d ? undefined : d)} />
        ))}
      </ChipGroup>

      <ChipGroup label="Saveurs">
        {FLAVORS.map((f) => (
          <Chip key={f} label={f} selected={flavors.includes(f)} onPress={() => toggleFlavor(f)} />
        ))}
      </ChipGroup>

      <ChipGroup label="Accord">
        {PAIRINGS.map((p) => (
          <Chip key={p} label={p} selected={pairing === p} onPress={() => setPairing(pairing === p ? undefined : p)} />
        ))}
      </ChipGroup>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Impressions, évolution, moment…" />

      <View style={{ gap: spacing.sm }}>
        <T variant="caption">Lieu</T>
        <T variant="bodyMuted">{location?.label ?? (location ? 'Position enregistrée' : 'Aucun lieu')}</T>
        {/* Wraps to two lines on small phones rather than cutting the labels. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Button label="Position actuelle" icon="locate" size="sm" variant="secondary" loading={locating} onPress={relocate} style={{ flexGrow: 1, flexBasis: 200 }} />
          {location && (
            <Button label="Retirer" icon="close" size="sm" variant="danger" onPress={() => setLocation(undefined)} style={{ flexGrow: 1, flexBasis: 110 }} />
          )}
        </View>
      </View>

      <View style={formStyles.actions}>
        <Button label="Annuler" variant="secondary" onPress={onDone} style={formStyles.actionShort} />
        <Button label="Enregistrer" icon="checkmark" onPress={save} style={formStyles.actionLong} />
      </View>
    </Card>
  );
}
