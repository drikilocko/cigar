import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Stepper } from '@/components/cellar/form';
import { CigarThumb } from '@/components/cigar-art';
import { AlertRing } from '@/components/cigar-card';
import { Icon } from '@/components/icons';
import { StockBadge } from '@/components/stock-badge';
import { Screen, T, TopBar, tap } from '@/components/ui';
import { useSnackbar, type Snack } from '@/components/undo-snackbar';
import { ALERT_META, isTriggered, useStockAlerts, type AlertState } from '@/lib/alerts';
import { useIsDesktop } from '@/lib/layout';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem } from '@/types';

/**
 * Stock alerts — full CRUD.
 *  Create: "Nouvelle alerte" → pick a cave cigar without alert.
 *  Read:   triggered first ("À réapprovisionner"), then watched.
 *  Update: inline threshold −/+, pause/resume.
 *  Delete: trash, immediate with a 5 s "Annuler".
 *  Act:    "Racheter" → /item/new?restock=<id> (adds a lot to the same card).
 */
export default function AlertsScreen() {
  const { list, triggered, withoutAlert } = useStockAlerts();
  const defaultThreshold = useStore((s) => s.settings.defaultAlertThreshold ?? 2);
  const setStockAlert = useStore((s) => s.setStockAlert);
  const removeStockAlert = useStore((s) => s.removeStockAlert);
  const [picking, setPicking] = useState(false);
  // One threshold for every alert created from the picker (starts at the settings default).
  const [pickThreshold, setPickThreshold] = useState<number | null>(null);
  const threshold = pickThreshold ?? defaultThreshold;
  const snack = useSnackbar();
  const desktop = useIsDesktop();
  // PC: alert cards in two columns instead of 1400-px-wide rows.
  const grid = desktop ? styles.grid : null;

  const watchAll = () => {
    const ids = withoutAlert.map((i) => i.id);
    ids.forEach((id) => setStockAlert(id, threshold));
    setPicking(false);
    snack.show({
      text: `${ids.length} alerte${ids.length > 1 ? 's' : ''} créée${ids.length > 1 ? 's' : ''} · seuil ${threshold}`,
      action: { label: 'Annuler', icon: 'undo', onPress: () => ids.forEach(removeStockAlert) },
    });
  };

  const watched = list.filter((a) => !isTriggered(a.state));

  return (
    <View style={{ flex: 1 }}>
    <Screen header={<TopBar title="Alertes de stock" onBack={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'cave' } }))} />}>
      {/* Summary — one line, no box */}
      <View style={styles.summary}>
        <View style={[styles.sumIcon, triggered.length > 0 && { backgroundColor: colors.emberSoft }]}>
          <Icon name="bell" size={22} color={triggered.length ? colors.ember : colors.gold} active />
        </View>
        <T variant="h3" style={{ flex: 1, minWidth: 0 }}>
          {triggered.length === 0 ? 'Tout est en stock' : `${triggered.length} cigare${triggered.length > 1 ? 's' : ''} à racheter`}
        </T>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={picking ? 'Fermer la sélection' : 'Nouvelle alerte'}
        onPress={() => {
          tap();
          setPicking((p) => !p);
        }}
        style={({ pressed }) => [styles.newBtn, desktop && styles.newBtnDesktop, picking && styles.newBtnOpen, pressed && { opacity: 0.85 }]}>
        <Icon name={picking ? 'close' : 'plus'} size={18} color={colors.gold} strokeWidth={2.2} />
        <T style={styles.newTxt}>{picking ? 'Fermer' : 'Nouvelle alerte'}</T>
      </Pressable>

      {picking && (
        <View style={styles.block}>
          {withoutAlert.length > 0 && (
            <View style={styles.pickHead}>
              <T variant="label" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>Seuil d’alerte</T>
              <Stepper value={threshold} onChange={setPickThreshold} min={0} max={99} size="sm" label="Seuil d’alerte" />
            </View>
          )}
          {withoutAlert.length > 1 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Surveiller tous les cigares (${withoutAlert.length})`}
              onPress={() => {
                tap();
                watchAll();
              }}
              style={({ pressed }) => [styles.allBtn, pressed && { opacity: 0.8 }]}>
              <Icon name="bell" size={18} color={colors.gold} active />
              <Text style={styles.allText} numberOfLines={1}>Tout sélectionner · {withoutAlert.length} cigares</Text>
            </Pressable>
          )}
          <T variant="caption" style={styles.cap}>
            Ou choisissez un cigare
          </T>
          {withoutAlert.length === 0 ? (
            <T variant="small" style={{ color: colors.textMuted }}>
              Tous vos cigares ont déjà une alerte.
            </T>
          ) : (
            withoutAlert.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Créer une alerte pour ${item.brand} ${item.line}`}
                onPress={() => {
                  tap();
                  setStockAlert(item.id, threshold);
                  if (withoutAlert.length <= 1) setPicking(false);
                }}
                style={({ pressed }) => [styles.pickRow, pressed && { backgroundColor: colors.surfaceHigh }]}>
                <CigarThumb shade={item.wrapperShade} photoUri={item.photoUri} height={44} style={styles.pickThumb} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={styles.name} numberOfLines={1}>
                    {item.brand}
                  </T>
                  <T variant="small" numberOfLines={1} style={{ color: colors.textMuted }}>
                    {item.line} · {stockOf(item)} en stock
                  </T>
                </View>
                <Icon name="plus" size={18} color={colors.gold} />
              </Pressable>
            ))
          )}
        </View>
      )}

      {list.length === 0 && !picking && (
        <View style={styles.empty}>
          <Icon name="bellOff" size={34} color={colors.textFaint} />
          <T variant="h3" style={{ textAlign: 'center' }}>
            Aucune alerte
          </T>
        </View>
      )}

      {triggered.length > 0 && (
        <View style={[styles.block, grid]}>
          {/* No caption: the summary above already says "N cigares à racheter". */}
          {triggered.map((a) => (
            <AlertRow key={a.item.id} item={a.item} state={a.state} onSnack={snack.show} />
          ))}
        </View>
      )}

      {watched.length > 0 && (
        <View style={styles.block}>
          <T variant="caption" style={styles.cap}>
            Surveillés
          </T>
          <View style={[{ gap: spacing.md }, grid]}>
          {watched.map((a) => (
            <AlertRow key={a.item.id} item={a.item} state={a.state} onSnack={snack.show} />
          ))}
          </View>
        </View>
      )}
    </Screen>
    {snack.node}
    </View>
  );
}

function AlertRow({ item, state, onSnack }: { item: CollectionItem; state: AlertState; onSnack: (s: Snack) => void }) {
  const desktop = useIsDesktop();
  const setStockAlert = useStore((s) => s.setStockAlert);
  const muteStockAlert = useStore((s) => s.muteStockAlert);
  const removeStockAlert = useStore((s) => s.removeStockAlert);
  const threshold = item.stockAlert?.threshold ?? 0;
  const muted = state === 'muted';
  const meta = ALERT_META[state];
  const triggered = isTriggered(state);

  const remove = () => {
    const prev = item.stockAlert;
    removeStockAlert(item.id);
    onSnack({
      text: `Alerte supprimée · ${item.brand}`,
      action: prev
        ? {
            label: 'Annuler',
            icon: 'undo',
            onPress: () => {
              setStockAlert(item.id, prev.threshold);
              if (prev.muted) muteStockAlert(item.id, true);
            },
          }
        : undefined,
    });
  };

  return (
    <View style={[styles.row, desktop && styles.rowDesktop]}>
      <AlertRing state={state} inset={1} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ouvrir ${item.brand} ${item.line}`}
        onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
        style={styles.rowTop}>
        <View style={styles.thumbWrap}>
          <CigarThumb shade={item.wrapperShade} photoUri={item.photoUri} height={56} style={styles.thumb} />
          <StockBadge item={item} compact style={styles.thumbBadge} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={styles.name} numberOfLines={1}>
            {item.brand}
          </T>
          <T variant="small" numberOfLines={1} style={{ color: colors.textMuted }}>
            {item.line}
          </T>
          {/* "Épuisé" is already on the thumbnail badge: only say what it doesn't. */}
          {(state === 'low' || muted) && (
            <T variant="small" style={{ color: muted ? colors.textFaint : colors.ember, marginTop: 2 }}>
              {meta.label}
            </T>
          )}
        </View>
        <Icon name="chevron" size={16} color={colors.textFaint} />
      </Pressable>

      <View style={styles.actions}>
        <View style={styles.stepper}>
          <StepBtn icon="minus" label="Baisser le seuil" disabled={threshold <= 0} onPress={() => setStockAlert(item.id, threshold - 1)} />
          <View style={{ alignItems: 'center', minWidth: 54 }}>
            <T style={styles.stepVal}>{threshold}</T>
            <T style={styles.stepLbl}>seuil</T>
          </View>
          <StepBtn icon="plus" label="Monter le seuil" disabled={threshold >= 99} onPress={() => setStockAlert(item.id, threshold + 1)} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Racheter ${item.brand} ${item.line}`}
            hitSlop={4}
            onPress={() => {
              tap();
              router.push({ pathname: '/item/new', params: { restock: item.id } });
            }}
            style={({ pressed }) => [styles.buy, !triggered && styles.buyQuiet, pressed && { opacity: 0.75 }]}>
            <Icon name="plus" size={16} color={triggered ? colors.onGold : colors.gold} strokeWidth={2.2} />
            <Text style={[styles.buyText, !triggered && { color: colors.gold }]}>Racheter</Text>
          </Pressable>
          <RoundBtn
            icon={muted ? 'bell' : 'bellOff'}
            label={muted ? 'Réactiver' : 'Mettre en pause'}
            onPress={() => muteStockAlert(item.id, !muted)}
          />
          <RoundBtn
            icon="trash"
            danger
            label="Supprimer l’alerte"
            onPress={remove}
          />
        </View>
      </View>
    </View>
  );
}

function StepBtn({ icon, label, onPress, disabled }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.step, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}>
      {icon === 'plus' ? (
        <Icon name="plus" size={16} color={colors.gold} strokeWidth={2.2} />
      ) : (
        <View style={{ width: 12, height: 2, borderRadius: 1, backgroundColor: colors.gold }} />
      )}
    </Pressable>
  );
}

function RoundBtn({ icon, label, onPress, danger }: { icon: 'bell' | 'bellOff' | 'trash'; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.round, danger && { backgroundColor: colors.dangerSoft }, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={18} color={danger ? colors.danger : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  sumIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  newBtn: {
    marginTop: spacing.xl,
    height: 50,
    borderRadius: radius.pill, borderCurve: 'continuous',
    // Secondary: the gold fill belongs to "Racheter", the action that matters on this screen.
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  newTxt: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },
  newBtnDesktop: { alignSelf: 'flex-start', paddingHorizontal: spacing.xxl },
  newBtnOpen: { backgroundColor: colors.surface, borderColor: colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  rowDesktop: { width: '49.4%' },
  block: { marginTop: spacing.xxl, gap: spacing.md },
  cap: { color: colors.textMuted, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  pickThumb: { width: 56, borderRadius: radius.sm },
  row: {
    padding: spacing.md,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumbWrap: { width: 70, paddingTop: 6, paddingRight: 6 },
  thumb: { width: 64, borderRadius: radius.md },
  thumbBadge: { top: -2, right: -8 },
  name: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: 4,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.bgElevated,
  },
  step: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  stepVal: { fontFamily: fonts.bold, fontSize: 17, color: colors.text, lineHeight: 20 },
  stepLbl: { fontFamily: fonts.medium, fontSize: 9, color: colors.textFaint, lineHeight: 12 },
  pickHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md, borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  allBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 46,
    borderRadius: radius.pill, borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.goldDeep,
    backgroundColor: colors.goldSoft,
    marginBottom: spacing.sm,
  },
  allText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 13.5, color: colors.gold },
  buy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  buyQuiet: { backgroundColor: colors.goldSoft },
  buyText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onGold },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
});
