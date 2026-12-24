/** Settings › Préférences: current location access, with the same help as the forms. */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { checkLocation, locateSession, type LocFailure, type PermissionStatus } from '@/lib/location';
import { colors, fonts, spacing } from '@/theme';

import { LocationHelp } from './location-help';

const LABEL: Record<PermissionStatus, string> = {
  granted: 'Autorisée',
  prompt: 'Pas encore autorisée',
  denied: 'Refusée',
  nogps: 'Localisation éteinte',
  insecure: 'Bloquée (adresse http)',
  unsupported: 'Non disponible',
};

export function LocationStatus() {
  const [st, setSt] = useState<PermissionStatus | 'checking'>('checking');
  const [fail, setFail] = useState<LocFailure | null>(null);

  const refresh = useCallback(async () => {
    setSt(await checkLocation());
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const tryNow = async () => {
    setSt('checking');
    const r = await locateSession({ ask: true });
    setFail(r.status === 'ok' ? null : r.status);
    await refresh();
  };

  const help: LocFailure | null = fail ?? (st === 'checking' || st === 'granted' ? null : st);
  const good = st === 'granted' && !fail;

  return (
    <View style={styles.wrap} testID="location-status">
      <View style={styles.row}>
        <Ionicons name={good ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={20} color={good ? colors.success : colors.textMuted} />
        <Text style={styles.label}>Accès à la position</Text>
        {st === 'checking' ? (
          <ActivityIndicator size="small" color={colors.gold} />
        ) : (
          <Text style={[styles.value, good && { color: colors.success }]}>{fail ? LABEL[fail === 'timeout' ? 'nogps' : fail] : LABEL[st]}</Text>
        )}
      </View>
      {help && st !== 'checking' && <LocationHelp state={help} onLocate={tryNow} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  value: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, textAlign: 'right' },
});
