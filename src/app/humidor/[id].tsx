import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { ChipGroup, Field, confirmAction, formStyles, notify, parseNum } from '@/components/cellar/form';
import { MoveSheet } from '@/components/cellar/move-sheet';
import { QuickReading, readingText, sameAsLastLabel, saveReading, staleLabel } from '@/components/cellar/quick-reading';
import { HumidityChart } from '@/components/cellar/humidity-chart';
import { MoreToggle } from '@/components/more-toggle';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Screen,
  SectionHeader,
  StickyBar,
  T,
  TopBar,
} from '@/components/ui';
import { CigarList, CigarToolbar, buildRows, matchRow, sortRows, type CigarSort } from '@/components/cellar/cigar-list';
import { useStickyList } from '@/components/cellar/list-tools';
import { useSnackbar } from '@/components/undo-snackbar';
import { money, shortDate } from '@/lib/format';
import { isInRange, useStore, valueOf } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Humidor } from '@/types';

const KINDS: Humidor['kind'][] = ['Bureau', 'Armoire', 'Tupperdor', 'Cave', 'Voyage'];

export default function HumidorDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const humidor = useStore((s) => s.humidors.find((h) => h.id === id));
  const allReadings = useStore((s) => s.readings);
  const allItems = useStore((s) => s.items);
  const addReading = useStore((s) => s.addReading);
  const updateHumidor = useStore((s) => s.updateHumidor);
  const removeHumidor = useStore((s) => s.removeHumidor);
  const removeReading = useStore((s) => s.removeReading);
  const updateItem = useStore((s) => s.updateItem);
  const snack = useSnackbar();

  const [readingOpen, setReadingOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  // Narrow phones (≤ 380 px): shorter labels so the wide-tracked captions never overflow their tiles.
  const narrow = useWindowDimensions().width < 380;
  const [draft, setDraft] = useState({ hMin: '', hMax: '', tMin: '', tMax: '', cap: '', name: '' });
  const [draftKind, setDraftKind] = useState<Humidor['kind']>('Armoire');

  const backToList = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/cellar', params: { tab: 'humidors' } });

  const readings = useMemo(
    () => allReadings.filter((r) => r.humidorId === id).sort((a, b) => a.at.localeCompare(b.at)),
    [allReadings, id],
  );
  const chartReadings = useMemo(() => readings.slice(-30), [readings]);
  const recent = useMemo(() => readings.slice(-6).reverse(), [readings]);
  const allLogs = useStore((s) => s.logs);
  const currency = useStore((s) => s.settings.currency);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<CigarSort>('date');
  const [reverse, setReverse] = useState(false);

  const inside = useMemo(() => allItems.filter((i) => i.humidorId === id), [allItems, id]);
  const allRows = useMemo(() => buildRows(inside, allLogs), [inside, allLogs]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortRows(allRows.filter((r) => matchRow(r, q)), sort, reverse);
  }, [allRows, query, sort, reverse]);
  const { limit, screenProps, onHeadLayout } = useStickyList(rows.length, `${query}|${sort}|${reverse}`);

  if (!humidor) {
    return (
      <Screen header={<TopBar title="Humidor" onBack={backToList} />}>
        <EmptyState
          icon="help-circle-outline"
          title="Humidor introuvable"
          body="Il a peut-être été supprimé."
          action="Voir mes humidors"
          onAction={() => router.replace({ pathname: '/cellar', params: { tab: 'humidors' } })}
        />
      </Screen>
    );
  }

  const last = readings[readings.length - 1];
  const count = allRows.reduce((n, x) => n + x.stock, 0);
  const value = inside.reduce((n, i) => n + valueOf(i), 0);
  const humOk = last ? last.humidity >= humidor.targetHumidityMin && last.humidity <= humidor.targetHumidityMax : undefined;
  const tempOk = last ? last.temperature >= humidor.targetTempMin && last.temperature <= humidor.targetTempMax : undefined;
  const allOk = isInRange(humidor, last);

  const stale = staleLabel(last);

  /** Saved → 5 s "Annuler" (removes that reading). */
  const onReadingSaved = (readingId: string | undefined, values: string) => {
    setReadingOpen(false);
    snack.show({ text: `Relevé enregistré · ${values}`, action: readingId ? { label: 'Annuler', icon: 'undo', onPress: () => removeReading(readingId) } : undefined });
  };

  const deleteReading = (r: (typeof readings)[number]) => {
    removeReading(r.id);
    snack.show({
      text: `Relevé du ${shortDate(r.at)} supprimé`,
      action: { label: 'Annuler', icon: 'undo', onPress: () => addReading({ humidorId: r.humidorId, humidity: r.humidity, temperature: r.temperature, at: r.at }) },
    });
  };

  const onMoved = (ids: string[], dest: Humidor | undefined) => {
    const n = inside.filter((i) => ids.includes(i.id)).length;
    snack.show({
      text: `${n} référence${n > 1 ? 's' : ''} déplacée${n > 1 ? 's' : ''} ${dest ? `vers ${dest.name}` : 'hors humidor'}`,
      action: { label: 'Annuler', icon: 'undo', onPress: () => ids.forEach((itemId) => updateItem(itemId, { humidorId: humidor.id })) },
    });
  };

  const startEdit = () => {
    setDraft({
      hMin: String(humidor.targetHumidityMin),
      hMax: String(humidor.targetHumidityMax),
      tMin: String(humidor.targetTempMin),
      tMax: String(humidor.targetTempMax),
      cap: String(humidor.capacity),
      name: humidor.name,
    });
    setDraftKind(humidor.kind);
    setEditing(true);
  };

  const saveEdit = () => {
    const [a, b, c, d, cap] = [draft.hMin, draft.hMax, draft.tMin, draft.tMax, draft.cap].map(parseNum);
    if (!draft.name.trim()) {
      notify('Nom requis', 'Donnez un nom à votre humidor.');
      return;
    }
    if ([a, b, c, d, cap].some((n) => !Number.isFinite(n)) || a >= b || c >= d || cap <= 0) {
      notify('Valeurs invalides', 'Vérifiez que chaque minimum est inférieur à son maximum.');
      return;
    }
    updateHumidor(humidor.id, {
      name: draft.name.trim(),
      kind: draftKind,
      targetHumidityMin: a,
      targetHumidityMax: b,
      targetTempMin: c,
      targetTempMax: d,
      capacity: Math.round(cap),
    });
    setEditing(false);
  };

  const addCigar = () => router.push({ pathname: '/item/new', params: { humidorId: humidor.id } });

  const onDelete = () =>
    confirmAction(
      'Supprimer cet humidor ?',
      `${humidor.name} et ses relevés seront supprimés. Vos cigares resteront dans votre cave, sans humidor.`,
      'Supprimer',
      () => {
        removeHumidor(humidor.id);
        router.replace({ pathname: '/cellar', params: { tab: 'humidors' } });
      },
    );

  return (
    <View style={{ flex: 1 }}>
    <Screen
      stickyHeaderIndices={[1]}
      keyboardDismissMode="on-drag"
      {...screenProps}
      header={
        <TopBar
          title={humidor.name}
          onBack={backToList}
        />
      }>
      <View onLayout={onHeadLayout}>
      <T variant="small" style={{ marginTop: spacing.sm }}>
        {humidor.kind} · {count}/{humidor.capacity} cigares · {money(value, currency)}
      </T>
      {stale && (
        <View style={styles.stale}>
          <Ionicons name="time-outline" size={14} color={colors.ember} />
          <Text style={styles.staleText}>{stale}</Text>
        </View>
      )}

      {/* Current conditions */}
      <View style={styles.tiles}>
        <BigTile icon="water" label="Humidité" value={last ? `${last.humidity}%` : '—'} ok={humOk} range={`${humidor.targetHumidityMin}–${humidor.targetHumidityMax} %`} />
        <BigTile icon="thermometer" label={narrow ? 'Temp.' : 'Température'} value={last ? `${last.temperature}°C` : '—'} ok={tempOk} range={`${humidor.targetTempMin}–${humidor.targetTempMax} °C`} />
      </View>
      {/* Only a problem deserves a sentence; "Dans la plage" is already on the tiles. */}
      {last && !allOk && (
        <View style={[styles.statusBar, { backgroundColor: colors.emberSoft }]}>
          <Ionicons name="warning" size={18} color={colors.ember} />
          <Text style={styles.statusText}>Ajustez l’humidification ou l’emplacement.</Text>
        </View>
      )}

      {/* Add reading — primary action: prefilled steppers, or one tap when nothing changed */}
      {readingOpen ? (
        <Card style={{ marginTop: spacing.xl, gap: spacing.md }}>
          <QuickReading humidor={humidor} onSaved={onReadingSaved} onCancel={() => setReadingOpen(false)} />
        </Card>
      ) : (
        <View style={[formStyles.actions, { marginTop: spacing.xl }]}>
          <Button label="Ajouter un relevé" icon="add" size="lg" onPress={() => setReadingOpen(true)} style={formStyles.actionLong} />
          {last && (
            <Button
              label={sameAsLastLabel(last)}
              icon="checkmark-done"
              variant="secondary"
              size="lg"
              onPress={() =>
                onReadingSaved(
                  saveReading(humidor.id, last.humidity, last.temperature),
                  readingText(last.humidity, last.temperature),
                )
              }
              style={formStyles.actionLong}
            />
          )}
        </View>
      )}

      {/* Chart */}
      {chartReadings.length > 1 && (
        <>
          <SectionHeader title="Humidité" />
          <HumidityChart readings={chartReadings} min={humidor.targetHumidityMin} max={humidor.targetHumidityMax} />
        </>
      )}

      <MoreToggle open={more} onToggle={() => setMore((o) => !o)} label="Voir plus" />
      {more && (
        <>

      {/* Target range */}
      <SectionHeader title="Réglages" action={editing ? undefined : 'Modifier'} onAction={startEdit} />
      {editing ? (
        <Card style={{ gap: spacing.lg }}>
          <Field label="Nom" value={draft.name} onChangeText={(v) => setDraft((d) => ({ ...d, name: v }))} />
          <ChipGroup label="Type">
            {KINDS.map((k) => (
              <Chip key={k} label={k} selected={draftKind === k} onPress={() => setDraftKind(k)} />
            ))}
          </ChipGroup>
          <View style={formStyles.row}>
            <Field label="Humidité min" value={draft.hMin} onChangeText={(v) => setDraft((d) => ({ ...d, hMin: v }))} keyboardType="decimal-pad" />
            <Field label="Humidité max" value={draft.hMax} onChangeText={(v) => setDraft((d) => ({ ...d, hMax: v }))} keyboardType="decimal-pad" />
          </View>
          <View style={formStyles.row}>
            <Field label="Temp. min" value={draft.tMin} onChangeText={(v) => setDraft((d) => ({ ...d, tMin: v }))} keyboardType="decimal-pad" />
            <Field label="Temp. max" value={draft.tMax} onChangeText={(v) => setDraft((d) => ({ ...d, tMax: v }))} keyboardType="decimal-pad" />
          </View>
          <Field label="Capacité" value={draft.cap} onChangeText={(v) => setDraft((d) => ({ ...d, cap: v }))} keyboardType="number-pad" />
          <View style={formStyles.actions}>
            <Button label="Annuler" variant="secondary" onPress={() => setEditing(false)} style={formStyles.actionShort} />
            <Button label="Enregistrer" icon="checkmark" onPress={saveEdit} style={formStyles.actionLong} />
          </View>
        </Card>
      ) : (
        <Card style={styles.rangeCard}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="caption" numberOfLines={1}>Humidité</T>
            <Text style={styles.rangeValue}>{humidor.targetHumidityMin}–{humidor.targetHumidityMax} %</Text>
          </View>
          <View style={styles.divider} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="caption" numberOfLines={1}>{narrow ? 'Temp.' : 'Température'}</T>
            <Text style={styles.rangeValue}>{humidor.targetTempMin}–{humidor.targetTempMax} °C</Text>
          </View>
        </Card>
      )}

      {/* Recent readings */}
      {recent.length > 0 && (
        <>
          <SectionHeader title="Derniers relevés" />
          <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
            {recent.map((r, i) => {
              const ok = isInRange(humidor, r);
              return (
                <View key={r.id} style={[styles.readingRow, i < recent.length - 1 && styles.rowBorder]}>
                  <View style={[styles.dot, { backgroundColor: ok ? colors.success : colors.ember }]} />
                  <T variant="label" style={{ flex: 1 }}>{shortDate(r.at)}</T>
                  <T variant="bodyMuted">{r.humidity}%</T>
                  <T variant="bodyMuted" style={{ width: 64, textAlign: 'right' }}>{r.temperature}°C</T>
                  <IconButton
                    icon="close"
                    size={30}
                    label="Supprimer ce relevé"
                    onPress={() => deleteReading(r)}
                  />
                </View>
              );
            })}
          </Card>
        </>
      )}

      <Button label="Supprimer l’humidor" icon="trash-outline" variant="ghost" onPress={onDelete} style={{ marginTop: spacing.xl }} />
        </>
      )}

      {/* Cigars inside */}
      <View style={styles.insideHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="h3" numberOfLines={1}>Cigares</T>
        </View>
        {inside.length > 0 && (
          <Button label="Déplacer" icon="swap-horizontal" variant="secondary" size="sm" onPress={() => setMoving(true)} />
        )}
      </View>
      </View>

      <StickyBar>
        {inside.length > 0 ? (
          <CigarToolbar
            query={query}
            onQuery={setQuery}
            placeholder="Rechercher"
            sort={sort}
            onSort={(k) => {
              setSort(k);
              setReverse(false);
            }}
            reverse={reverse}
            onReverse={() => setReverse((r) => !r)}
          />
        ) : null}
      </StickyBar>

      {inside.length === 0 ? (
        <Card onPress={addCigar} style={{ marginTop: spacing.md }}>
          <T variant="label">Ajouter un cigare ici</T>
        </Card>
      ) : rows.length === 0 ? (
        <View style={{ alignItems: 'center' }}>
          <EmptyState icon="search-outline" title="Aucun résultat" body="Essayez un autre nom." />
          <Button label="Tout afficher" icon="refresh" variant="secondary" onPress={() => setQuery('')} />
        </View>
      ) : (
        <>
          <CigarList rows={rows} sort={sort} limit={limit} />
          <Button label="Ajouter un cigare ici" icon="add" variant="secondary" onPress={addCigar} style={{ marginTop: spacing.lg }} />
        </>
      )}
    </Screen>
    {moving && <MoveSheet from={humidor} items={inside} onClose={() => setMoving(false)} onMoved={onMoved} />}
    {snack.node}
    </View>
  );
}

function BigTile({
  icon,
  label,
  value,
  ok,
  range,
}: {
  icon: 'water' | 'thermometer';
  label: string;
  value: string;
  ok?: boolean;
  range: string;
}) {
  const tone = ok === undefined ? colors.textMuted : ok ? colors.success : colors.ember;
  return (
    <Card style={styles.bigTile}>
      <View style={styles.tileHead}>
        <Ionicons name={icon} size={18} color={colors.gold} />
        <T variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>{label}</T>
      </View>
      <Text style={styles.bigValue} numberOfLines={1}>{value}</Text>
      {/* One line: the dot colour says in / out of range, the text says the target. */}
      <View
        accessible
        accessibilityLabel={`${ok === undefined ? 'Aucun relevé' : ok ? 'Dans la plage' : 'Hors plage'}, cible ${range}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <T variant="small" numberOfLines={1} style={{ color: ok === false ? colors.ember : colors.textMuted, flexShrink: 1 }}>
          {range}
        </T>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xxl },
  bigTile: { flex: 1, minWidth: 0, gap: 6, backgroundColor: '#211B14', borderColor: '#3A2E1E' },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bigValue: { fontFamily: fonts.display, fontSize: 38, lineHeight: 46, color: colors.text },
  statusBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderCurve: 'continuous', marginTop: spacing.md },
  statusText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  rangeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  rangeValue: { fontFamily: fonts.bold, fontSize: 20, color: colors.text, marginTop: 4 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.border },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  insideHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xxl, marginBottom: spacing.sm },
  stale: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.emberSoft },
  staleText: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.ember },
});
