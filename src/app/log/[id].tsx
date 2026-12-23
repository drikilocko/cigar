import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { LogEditor } from '@/components/journal/log-editor';
import { SUB_RATINGS, durationLabel, longDate, timeLabel } from '@/components/journal/meta';
import {
  Banner,
  Button,
  Card,
  Chip,
  CigarThumb,
  EmptyState,
  IconButton,
  Row,
  Screen,
  SectionHeader,
  Stars,
  T,
  TopBar,
} from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { mapsUrl } from '@/lib/location';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';


/** Session detail: what, when, how it tasted, where. */
export default function LogDetail() {
  const { id, saved, left } = useLocalSearchParams<{ id: string; saved?: string; left?: string }>();
  const log = useStore((s) => s.logs.find((l) => l.id === id));
  const item = useStore((s) => (log?.itemId ? s.items.find((i) => i.id === log.itemId) : undefined));
  const removeLog = useStore((s) => s.removeLog);
  const [editing, setEditing] = useState(false);
  const backToJournal = () => (router.canGoBack() ? router.back() : router.replace('/journal'));

  if (!log) {
    return (
      <Screen header={<TopBar title="Dégustation" onBack={backToJournal} />}>
        <EmptyState
          icon="flame-outline"
          title="Dégustation introuvable"
          body="Elle a peut-être été supprimée."
          action="Voir le journal"
          onAction={() => router.replace('/journal')}
        />
      </Screen>
    );
  }

  const cat = catalogById(log.catalogId);
  const shade = item?.wrapperShade ?? cat?.wrapperShade ?? 'Colorado';
  const sub = item ? `${item.vitola} · ${item.country}` : cat ? `${cat.vitola} · ${cat.country}` : undefined;

  const confirmDelete = () => {
    const doDelete = () => {
      removeLog(log.id);
      router.canGoBack() ? router.back() : router.replace('/journal');
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Supprimer cette dégustation ?')) doDelete();
      return;
    }
    Alert.alert('Supprimer cette dégustation ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: doDelete },
    ]);
  };

  const openMaps = async () => {
    if (!log.location) return;
    const url = mapsUrl(log.location);
    const { latitude: lat, longitude: lng } = log.location;
    try {
      await Linking.openURL(url);
    } catch {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`).catch(() => {});
    }
  };

  return (
    <Screen
      header={
        <TopBar
          title="Dégustation"
          onBack={backToJournal}
          right={
            <>
              <IconButton
                icon={editing ? 'close' : 'create-outline'}
                label={editing ? 'Fermer l’édition' : 'Modifier'}
                onPress={() => setEditing((e) => !e)}
              />
              <IconButton icon="trash-outline" label="Supprimer" tone="danger" onPress={confirmDelete} />
            </>
          }
        />
      }>
      {saved === '1' && (
        <View style={{ marginBottom: spacing.md }}>
          <Banner
            icon="checkmark-circle"
            tone="success"
            text={
              left != null
                ? `Dégustation enregistrée. 1 cigare retiré de votre cave — il en reste ${left}.`
                : 'Dégustation enregistrée dans votre journal.'
            }
          />
        </View>
      )}

      {editing && <LogEditor log={log} onDone={() => setEditing(false)} />}

      {/* Hero */}
      <Card style={styles.hero}>
        <CigarThumb shade={shade} photoUri={item?.photoUri} height={120} />
        <T variant="h1" style={{ marginTop: spacing.lg }}>{log.cigarName}</T>
        {sub && <T variant="small" style={{ marginTop: 2 }}>{sub}</T>}
        <View style={styles.meta}>
          <Meta icon="calendar-outline" text={longDate(log.smokedAt)} />
          <Meta icon="time-outline" text={`${timeLabel(log.smokedAt)} · ${durationLabel(log.durationMin)}`} />
        </View>
        <View style={styles.overall}>
          <Text style={styles.overallValue}>{log.overall ? log.overall.toFixed(1).replace('.', ',') : '—'}</Text>
          <View style={{ gap: 4, flexShrink: 1, minWidth: 0 }}>
            <Stars value={log.overall} size={24} />
            <T variant="small">Note globale</T>
          </View>
        </View>
      </Card>

      {/* Location */}
      <SectionHeader title="Lieu" />
      {log.location ? (
        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <View style={styles.pin}>
              <Ionicons name="location" size={20} color={colors.onGold} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.placeLabel}>{log.location.label ?? 'Position enregistrée'}</Text>
              <T variant="small">
                {log.location.latitude.toFixed(5)}, {log.location.longitude.toFixed(5)}
              </T>
            </View>
          </View>
          <Button label="Ouvrir dans Plans" icon="map-outline" variant="secondary" size="sm" onPress={openMaps} />
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Ionicons name="location-outline" size={20} color={colors.textFaint} />
            <T variant="bodyMuted" style={{ flex: 1 }}>Aucun lieu enregistré pour cette dégustation.</T>
          </View>
        </Card>
      )}

      {/* Sub-ratings */}
      <SectionHeader title="Évaluation détaillée" />
      <Card style={{ gap: spacing.md }}>
        {SUB_RATINGS.map((r) => {
          const v = log.ratings[r.key] ?? 0;
          return (
            <View key={r.key} style={{ gap: 6 }}>
              <View style={styles.barHead}>
                <Text style={styles.barLabel}>{r.label}</Text>
                <Text style={styles.barValue}>{v ? `${v}/5` : '—'}</Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${(v / 5) * 100}%` }]} />
              </View>
            </View>
          );
        })}
      </Card>

      {log.flavors.length > 0 && (
        <>
          <SectionHeader title="Saveurs" />
          <View style={styles.wrap}>
            {log.flavors.map((f) => (
              <Chip key={f} label={f} />
            ))}
          </View>
        </>
      )}

      {(log.pairing || log.notes) && (
        <>
          <SectionHeader title="Notes" />
          <Card style={{ gap: spacing.md }}>
            {log.pairing && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Ionicons name="wine-outline" size={18} color={colors.gold} />
                <T variant="label">Accord : {log.pairing}</T>
              </View>
            )}
            {log.notes && <T variant="body">{log.notes}</T>}
          </Card>
        </>
      )}

      {(item || cat) && (
        <>
          <SectionHeader title="Le cigare" />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {item && (
              <Row
                icon="file-tray-stacked-outline"
                label="Voir dans ma cave"
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
                last={!cat}
              />
            )}
            {cat && (
              <Row
                icon="book-outline"
                label="Fiche du catalogue"
                onPress={() => router.push({ pathname: '/cigar/[id]', params: { id: cat.id } })}
                last
              />
            )}
          </Card>
        </>
      )}

      <Button
        label="Supprimer la dégustation"
        icon="trash-outline"
        variant="danger"
        onPress={confirmDelete}
        style={{ marginTop: spacing.xxl }}
      />
    </Screen>
  );
}

function Meta({ icon, text }: { icon: 'calendar-outline' | 'time-outline'; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      {/* Sentence case only ("Dimanche 20 décembre", "1 h 15"): capitalize would give "1 H 15". */}
      <T variant="small" style={{ flexShrink: 1, minWidth: 0 }}>{text.charAt(0).toUpperCase() + text.slice(1)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingBottom: spacing.xl },
  meta: { gap: 6, marginTop: spacing.md },
  overall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  overallValue: { fontFamily: fonts.display, fontSize: 44, lineHeight: 50, color: colors.gold },
  pin: { width: 40, height: 40, borderRadius: 20, borderCurve: 'continuous', backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  placeLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  barLabel: { flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  barValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  barTrack: { height: 6, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.gold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
