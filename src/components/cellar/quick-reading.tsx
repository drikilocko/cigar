import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Stepper, fmtNum, formStyles } from '@/components/cellar/form';
import { Button, T } from '@/components/ui';
import { latestReading, useStore } from '@/store';
import { colors, spacing } from '@/theme';
import type { Humidor, HumidorReading } from '@/types';

const DAY = 86_400_000;

/** Whole calendar days since the reading (0 = today). */
export function readingAgeDays(r?: HumidorReading, now = Date.now()) {
  if (!r) return undefined;
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  return Math.round((start(now) - start(new Date(r.at).getTime())) / DAY);
}

/** "Pas de relevé depuis 3 j" once a humidor has gone 2+ days without a reading. */
export function staleLabel(r?: HumidorReading) {
  const d = readingAgeDays(r);
  return d !== undefined && d >= 2 ? `Pas de relevé depuis ${d} j` : undefined;
}

/** Label of the one-tap "same values as last time" action. */
export const sameAsLastLabel = (r: HumidorReading) => (readingAgeDays(r) === 1 ? 'Identique à hier' : 'Identique au dernier');

/** "68 % · 19,5 °C" */
export const readingText = (humidity: number, temperature: number) => `${fmtNum(humidity)} % · ${fmtNum(temperature)} °C`;

/** Save a reading and return its id (readings are appended). */
export function saveReading(humidorId: string, humidity: number, temperature: number) {
  useStore.getState().addReading({ humidorId, humidity, temperature });
  const all = useStore.getState().readings;
  return all[all.length - 1]?.id;
}

/**
 * Inline reading form: % and °C steppers prefilled with the last reading (or the middle of
 * the target range), typeable, hold ± to go fast. One tap "Identique à hier" when nothing changed.
 */
export function QuickReading({
  humidor,
  onSaved,
  onCancel,
}: {
  humidor: Humidor;
  onSaved: (readingId: string | undefined, values: string) => void;
  onCancel: () => void;
}) {
  const last = useStore((s) => latestReading(s.readings, humidor.id));
  const [hum, setHum] = useState(last?.humidity ?? Math.round((humidor.targetHumidityMin + humidor.targetHumidityMax) / 2));
  const [temp, setTemp] = useState(last?.temperature ?? Math.round((humidor.targetTempMin + humidor.targetTempMax) / 2));
  const same = !!last && last.humidity === hum && last.temperature === temp;

  const save = (h: number, t: number) => onSaved(saveReading(humidor.id, h, t), readingText(h, t));
  const okH = hum >= humidor.targetHumidityMin && hum <= humidor.targetHumidityMax;
  const okT = temp >= humidor.targetTempMin && temp <= humidor.targetTempMax;

  return (
    <View style={styles.root}>
      <Line icon="water" label="Humidité" ok={okH}>
        <Stepper value={hum} onChange={setHum} min={1} max={100} size="sm" label="Humidité (%)" />
      </Line>
      <Line icon="thermometer" label="Temp." ok={okT}>
        <Stepper value={temp} onChange={setTemp} min={-10} max={50} step={0.5} size="sm" label="Température (°C)" />
      </Line>
      <View style={formStyles.actions}>
        <Button label="Annuler" variant="secondary" size="sm" onPress={onCancel} style={formStyles.actionShort} />
        <Button
          label={same ? 'Identique' : 'Enregistrer'}
          icon="checkmark"
          size="sm"
          onPress={() => save(hum, temp)}
          style={formStyles.actionLong}
        />
      </View>
    </View>
  );
}

function Line({ icon, label, ok, children }: { icon: 'water' | 'thermometer'; label: string; ok: boolean; children: ReactNode }) {
  // The icon carries the in-range state (green / ember) so the label never truncates on 320 px.
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={18} color={ok ? colors.success : colors.ember} accessibilityLabel={ok ? 'Dans la plage' : 'Hors plage'} />
      <T variant="label" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>{label}</T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
