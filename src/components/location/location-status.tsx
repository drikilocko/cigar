/** Settings › Préférences: current location access, with the same help as the forms. */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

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

// Last known permission state: later visits render the final layout on the first frame
// instead of a spinner row that grows into the help panel (layout jump).
let lastSt: PermissionStatus | 'checking' = 'checking';
// Web: the permission query is cheap and never prompts, so warm it as soon as the module loads.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  void checkLocation().then((s) => {
    if (lastSt === 'checking') lastSt = s;
  });
}

export function LocationStatus() {
  const [st, setSt] = useState<PermissionStatus | 'checking'>(lastSt);
  const [fail, setFail] = useState<LocFailure | null>(null);

  const refresh = useCallback(async () => {
    const next = await checkLocation();
    lastSt = next;
    setSt(next);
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
