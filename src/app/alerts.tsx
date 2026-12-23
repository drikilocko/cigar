import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { confirmAction } from '@/components/cellar/form';
import { CigarThumb } from '@/components/cigar-art';
import { AlertRing } from '@/components/cigar-card';
import { Icon } from '@/components/icons';
import { StockBadge } from '@/components/stock-badge';
import { Screen, T, TopBar, tap } from '@/components/ui';
import { ALERT_META, isTriggered, useStockAlerts, type AlertState } from '@/lib/alerts';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem } from '@/types';

/**
 * Stock alerts — full CRUD.
 *  Create: "Nouvelle alerte" → pick a cave cigar without alert.
 *  Read:   triggered first ("À réapprovisionner"), then watched.
 *  Update: inline threshold −/+, pause/resume.
 *  Delete: trash.
 */
export default function AlertsScreen() {
  const { list, triggered, withoutAlert } = useStockAlerts();
  const defaultThreshold = useStore((s) => s.settings.defaultAlertThreshold ?? 2);
  const setStockAlert = useStore((s) => s.setStockAlert);
  const [picking, setPicking] = useState(false);

  const watched = list.filter((a) => !isTriggered(a.state));

  return (
    <Screen header={<TopBar title="Alertes de stock" onBack={() => (router.canGoBack() ? router.back() : router.replace('/cellar'))} />}>
      {/* Summary */}
      <View style={styles.summary}>
        <View style={[styles.sumIcon, triggered.length > 0 && { backgroundColor: colors.emberSoft }]}>
          <Icon name="bell" size={22} color={triggered.length ? colors.ember : colors.gold} active />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="h3">
            {triggered.length === 0 ? 'Tout est en stock' : `${triggered.length} cigare${triggered.length > 1 ? 's' : ''} à racheter`}
          </T>
          <T variant="small" style={{ color: colors.textMuted }}>
            {list.length} alerte{list.length > 1 ? 's' : ''} · prévenu quand le stock atteint le seuil
          </T>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={picking ? 'Fermer la sélection' : 'Nouvelle alerte'}
        onPress={() => {
          tap();
          setPicking((p) => !p);
        }}
        style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.85 }]}>
        <Icon name={picking ? 'chevron' : 'plus'} size={18} color={colors.onGold} strokeWidth={2.2} />
        <T style={styles.newTxt}>{picking ? 'Fermer' : 'Nouvelle alerte'}</T>
      </Pressable>

      {picking && (
        <View style={styles.block}>
          <T variant="caption" style={styles.cap}>
            Choisissez un cigare · seuil {defaultThreshold}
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
                  setStockAlert(item.id, defaultThreshold);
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
          <T variant="small" style={{ color: colors.textMuted, textAlign: 'center' }}>
            Créez une alerte pour savoir quand racheter vos cigares préférés.
          </T>
        </View>
      )}

      {triggered.length > 0 && (
        <View style={styles.block}>
          <T variant="caption" style={styles.cap}>
            À réapprovisionner
          </T>
          {triggered.map((a) => (
            <AlertRow key={a.item.id} item={a.item} state={a.state} />
          ))}
        </View>
      )}

      {watched.length > 0 && (
        <View style={styles.block}>
          <T variant="caption" style={styles.cap}>
            Surveillés
          </T>
          {watched.map((a) => (
            <AlertRow key={a.item.id} item={a.item} state={a.state} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function AlertRow({ item, state }: { item: CollectionItem; state: AlertState }) {
  const setStockAlert = useStore((s) => s.setStockAlert);
  const muteStockAlert = useStore((s) => s.muteStockAlert);
  const removeStockAlert = useStore((s) => s.removeStockAlert);
  const threshold = item.stockAlert?.threshold ?? 0;
  const muted = state === 'muted';
  const meta = ALERT_META[state];

  return (
    <View style={styles.row}>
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
          <T variant="small" style={{ color: isTriggered(state) ? colors.ember : colors.textFaint, marginTop: 2 }}>
            {meta.label || 'Surveillé'} · alerte à {threshold}
          </T>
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
          <RoundBtn
            icon={muted ? 'bell' : 'bellOff'}
            label={muted ? 'Réactiver' : 'Mettre en pause'}
            onPress={() => muteStockAlert(item.id, !muted)}
          />
          <RoundBtn
            icon="trash"
            danger
            label="Supprimer l’alerte"
            onPress={() =>
              confirmAction('Supprimer l’alerte ?', `${item.brand} ${item.line} ne sera plus surveillé.`, 'Supprimer', () =>
                removeStockAlert(item.id),
              )
            }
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
    padding: spacing.lg,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  sumIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  newBtn: {
    marginTop: spacing.md,
    height: 50,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  newTxt: { fontFamily: fonts.bold, fontSize: 15, color: colors.onGold },
  block: { marginTop: spacing.xl, gap: spacing.sm },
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
  stepLbl: { fontFamily: fonts.medium, fontSize: 10, color: colors.textFaint, lineHeight: 12 },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
});
