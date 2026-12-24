import { Ionicons } from '@expo/vector-icons';
import { openCigar } from '@/components/discover';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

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
import { useStore, type RemovedLog } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';


/** Session detail: what, when, how it tasted, where. */
export default function LogDetail() {
  const { id, saved, left } = useLocalSearchParams<{ id: string; saved?: string; left?: string }>();
  const log = useStore((s) => s.logs.find((l) => l.id === id));
  const item = useStore((s) => (log?.itemId ? s.items.find((i) => i.id === log.itemId) : undefined));
  // "Not owned" = no card for this cigar in the cave at all (then we offer to add it).
  const owned = useStore((s) => !!log && s.items.some((i) => i.id === log.itemId || (!!log.catalogId && i.catalogId === log.catalogId)));
  const removeLog = useStore((s) => s.removeLog);
  const restoreLog = useStore((s) => s.restoreLog);
  const [editing, setEditing] = useState(false);
  const [removed, setRemoved] = useState<RemovedLog | null>(null);
  const backToJournal = () => (router.canGoBack() ? router.back() : router.replace('/journal'));

  // After a delete, the page offers "Annuler" for a few seconds, then goes back by itself.
  useEffect(() => {
    if (!removed || log) return;
    const t = setTimeout(backToJournal, UNDO_MS);
    return () => clearTimeout(t);
  }, [removed, log]);

  if (!log && removed) {
    return (
      <Screen header={<TopBar title="Dégustation" onBack={backToJournal} />}>
        <Card style={styles.removed}>
          <View style={styles.removedIcon}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </View>
          <T variant="h3" style={{ textAlign: 'center' }}>Dégustation supprimée</T>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            {removed.restored ? 'Le cigare a été remis dans votre cave.' : 'Elle a été retirée de votre journal.'}
          </T>
          <View style={styles.actions}>
            <Button label="Annuler" icon="arrow-undo" variant="secondary" style={styles.action} onPress={() => restoreLog(removed)} />
            <Button label="Journal" icon="book-outline" style={styles.action} onPress={backToJournal} />
          </View>
        </Card>
      </Screen>
    );
  }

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

  // No confirmation dialog: the delete can be undone from the next screen state.
  const remove = () => {
    setEditing(false);
    setRemoved(removeLog(log.id));
  };
  const again = () => router.push({ pathname: '/log/new', params: { again: log.id } });
  const addToCave = () =>
    router.push({ pathname: '/item/new', params: cat ? { catalogId: cat.id } : { brand: log.cigarName } });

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
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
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
              <IconButton icon="trash-outline" label="Supprimer" tone="danger" onPress={remove} />
            </>
          }
        />
      }>
      {saved === '1' && (
        <View style={{ marginBottom: spacing.md, gap: spacing.sm }}>
          <Banner
            icon="checkmark-circle"
            tone="success"
            text={
              left != null
                ? `Dégustation enregistrée. 1 cigare retiré de votre cave — il en reste ${left}.`
                : 'Dégustation enregistrée dans votre journal.'
            }
          />
          {/* Next steps right away: a 2nd cigar the same evening, or keep this one in the cave. */}
          <View style={styles.actions}>
            <Button label="Noter un autre" icon="add" variant="secondary" size="sm" style={styles.actionWide} onPress={() => router.push('/log/new')} />
            <Button label="Voir le journal" icon="book-outline" variant="secondary" size="sm" style={styles.actionWide} onPress={() => router.replace('/journal')} />
          </View>
          {!owned && <Button label="Ajouter à ma cave" icon="archive-outline" size="sm" onPress={addToCave} />}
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
        <Button label="Refumer" icon="repeat" variant="secondary" style={{ marginTop: spacing.lg }} onPress={again} />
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
                onPress={() => openCigar(cat.id)}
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
        onPress={remove}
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

const UNDO_MS = 5000;

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignSelf: 'stretch' },
  action: { flexGrow: 1, flexBasis: 140 },
  // Side by side only when both labels fit (wide phones, desktop).
  actionWide: { flexGrow: 1, flexBasis: 220 },
  removed: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl, paddingVertical: spacing.xxl },
  removedIcon: {
    width: 52,
    height: 52,
    borderRadius: 26, borderCurve: 'continuous',
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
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
  placeLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  barLabel: { flexShrink: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  barValue: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  barTrack: { height: 6, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.gold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
