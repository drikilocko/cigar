import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Field, ChipGroup, formStyles } from '@/components/cellar/form';
import { Button, Card, Chip, Stars, T, tap } from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { LocationHelp, PlacePicker } from '@/components/location/location-help';
import { locateSession, type LocFailure } from '@/lib/location';
import { placeTitle, useRecentPlaces } from '@/lib/location-places';
import { useStore } from '@/store';
import { colors, fonts, spacing } from '@/theme';
import { FLAVORS, type Flavor, type GeoPlace, type SmokeLog, type SubRatings } from '@/types';

import { DURATIONS, SUB_RATINGS, durationLabel, pairingOptions } from './meta';
import { WhenPicker } from './when-picker';

/** Inline editor for an existing smoking session (Update of the CRUD). */
export function LogEditor({ log, onDone }: { log: SmokeLog; onDone: () => void }) {
  const updateLog = useStore((s) => s.updateLog);
  const logs = useStore((s) => s.logs);
  const [name, setName] = useState(log.cigarName);
  const [smokedAt, setSmokedAt] = useState(log.smokedAt);
  const [ratings, setRatings] = useState<SubRatings>(log.ratings);
  const [overall, setOverall] = useState(log.overall);
  // Detailed criteria stay folded unless this tasting already has some.
  const [detailed, setDetailed] = useState(() => Object.values(log.ratings).some((v) => v > 0));
  const [duration, setDuration] = useState<number | undefined>(log.durationMin);
  const [flavors, setFlavors] = useState<Flavor[]>(log.flavors);
  const [pairing, setPairing] = useState<string | undefined>(log.pairing);
  const [notes, setNotes] = useState(log.notes ?? '');
  const [location, setLocation] = useState<GeoPlace | undefined>(log.location);
  const [locating, setLocating] = useState(false);
  const [locFail, setLocFail] = useState<LocFailure | null>(null);

  // Same order as the new-tasting form: the cigar's own flavors first.
  const flavorOptions = useMemo(() => {
    const sheet = catalogById(log.catalogId)?.flavors ?? [];
    return [...sheet, ...FLAVORS.filter((f) => !sheet.includes(f))];
  }, [log.catalogId]);
  const durations = duration && !DURATIONS.includes(duration) ? [...DURATIONS, duration].sort((a, b) => a - b) : DURATIONS;
  const usualPlaces = useRecentPlaces(4, log.id);

  const toggleFlavor = (f: Flavor) =>
    setFlavors((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));

  const relocate = async () => {
    setLocating(true);
    setLocFail(null);
    const r = await locateSession();
    if (r.status === 'ok') setLocation(r.place);
    else setLocFail(r.status);
    setLocating(false);
  };

  const save = () => {
    updateLog(log.id, {
      cigarName: name.trim() || log.cigarName,
      smokedAt,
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
        <Stars value={overall} onChange={setOverall} size={32} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: detailed }}
        onPress={() => {
          tap();
          setDetailed((d) => !d);
        }}
        style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.7 }]}>
        <Text style={styles.toggleText}>Détailler</Text>
        <Ionicons name={detailed ? 'chevron-up' : 'chevron-down'} size={16} color={colors.gold} />
      </Pressable>
      {detailed &&
        SUB_RATINGS.map((r) => (
          <View key={r.key} style={styles.ratingRow}>
            <T variant="label" style={{ flexShrink: 1, minWidth: 0 }}>{r.label}</T>
            <Stars
              value={ratings[r.key]}
              onChange={(v) => setRatings((cur) => ({ ...cur, [r.key]: cur[r.key] === v ? 0 : v }))}
              size={22}
            />
          </View>
        ))}

      <View style={{ gap: spacing.sm }}>
        <T variant="caption">Quand</T>
        <WhenPicker value={smokedAt} onChange={setSmokedAt} initialMode={null} />
      </View>

      <ChipGroup label="Durée">
        {durations.map((d) => (
          <Chip key={d} label={durationLabel(d)} selected={duration === d} onPress={() => setDuration(duration === d ? undefined : d)} />
        ))}
      </ChipGroup>

      <ChipGroup label="Saveurs">
        {flavorOptions.map((f) => (
          <Chip key={f} label={f} selected={flavors.includes(f)} onPress={() => toggleFlavor(f)} />
        ))}
      </ChipGroup>

      <ChipGroup label="Accord">
        {pairingOptions(pairing).map((p) => (
          <Chip key={p} label={p} selected={pairing === p} onPress={() => setPairing(pairing === p ? undefined : p)} />
        ))}
      </ChipGroup>

      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Impressions, évolution, moment…" />

      <View style={{ gap: spacing.sm }}>
        <T variant="caption">Lieu</T>
        <T variant="bodyMuted">{location ? placeTitle(location) || 'Position enregistrée' : 'Aucun lieu'}</T>
        {locFail && <LocationHelp state={locFail} onLocate={relocate} />}
        {/* Where it was smoked is usually a usual place, not where the user is now. */}
        <PlacePicker recent={usualPlaces} selected={location} onPick={(p) => { setLocFail(null); setLocation(p); }} title="Lieux habituels" />
        {/* Wraps to two lines on small phones rather than cutting the labels. */}
        <View style={styles.wrap}>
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

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 2 },
  toggleText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
});
