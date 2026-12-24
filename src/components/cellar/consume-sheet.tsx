/**
 * "Sortie de stock" bottom sheet — opened by the "−" of a cave card.
 * iPhone-style sheet sliding up from the bottom (continuous top corners, grabber,
 * drag-down to dismiss), in 4 short steps, each answered by one tap:
 *   1. Combien ?            (skipped when only 1 in stock)
 *   2. Que s'est-il passé ? (Dégusté, Partagé, Offert, Abîmé, Perdu, Vendu, Autre)
 *   3. Détails              (note, à qui, avec qui, prix — all optional)
 *   4. Récapitulatif        → Confirmer (one store action: stock + history + journal)
 * The place is captured automatically as soon as the sheet opens (same helper as a tasting),
 * and a 5 s "Annuler" snackbar (MoveUndoToast, mounted at the root) can revert the move.
 */
import { StaggerElement } from '@/components/ui/stagger';
import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Icon, type IconGlyph } from '@/components/icons';
import { CigarThumb, Glass, Stars, tap } from '@/components/ui';
import { cigarImage } from '@/data/cigar-images';
import { money } from '@/lib/format';
import { useIsDesktop } from '@/lib/layout';
import { locateSession, type PlaceResult } from '@/lib/location';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CollectionItem, GeoPlace, StockMove, StockMoveReason } from '@/types';

const native = Platform.OS !== 'web';
const SHEET_RADIUS = 30;

/* ---------------- Reasons ---------------- */

export const MOVE_REASONS: Record<StockMoveReason, { icon: IconGlyph; label: string; sub: string; tint: string }> = {
  smoked: { icon: 'flame', label: 'Dégusté', sub: 'Fumé par moi', tint: colors.ember },
  shared: { icon: 'users', label: 'Partagé', sub: 'Fumé à plusieurs', tint: colors.gold },
  gifted: { icon: 'gift', label: 'Offert', sub: 'Donné à quelqu’un', tint: colors.gold },
  damaged: { icon: 'broken', label: 'Abîmé', sub: 'Cape fendue, sec, moisi…', tint: colors.warning },
  lost: { icon: 'lost', label: 'Perdu', sub: 'Introuvable, oublié…', tint: colors.textMuted },
  sold: { icon: 'coins', label: 'Vendu ou échangé', sub: 'Contre de l’argent ou un autre cigare', tint: colors.success },
  other: { icon: 'dots', label: 'Autre', sub: 'Correction d’inventaire…', tint: colors.textMuted },
  // Stock entry ("+" on a card) — not offered in the exit sheet.
  added: { icon: 'plus', label: 'Ajouté', sub: 'Achat de 1 au dernier prix', tint: colors.success },
};
const REASON_ORDER: StockMoveReason[] = ['smoked', 'shared', 'gifted', 'damaged', 'lost', 'sold', 'other'];

/** "−3 · Offert à Marc" */
export function moveTitle(m: Pick<StockMove, 'quantity' | 'reason' | 'recipient' | 'withWho'>) {
  const r = MOVE_REASONS[m.reason];
  let label = r.label;
  if (m.reason === 'gifted' && m.recipient) label = `Offert à ${m.recipient}`;
  if (m.reason === 'shared' && m.withWho) label = `Partagé avec ${m.withWho}`;
  return `${m.reason === 'added' ? '+' : '−'}${m.quantity} · ${label}`;
}

/* ---------------- Undo snackbar (global) ---------------- */

type UndoEntry = { key: number; moveId: string; text: string };
const useUndo = create<{ entry: UndoEntry | null; show: (moveId: string, text: string) => void; clear: () => void }>((set) => ({
  entry: null,
  show: (moveId, text) => set({ entry: { key: Date.now(), moveId, text } }),
  clear: () => set({ entry: null }),
}));

const UNDO_MS = 5000;

/** Show the global 5 s "Annuler" snackbar for a stock move (any screen). */
export const showMoveUndo = (moveId: string, text: string) => useUndo.getState().show(moveId, text);

/** Mounted once at the root: "−2 Cohiba Robusto · Offert   [Annuler]" for 5 s after a confirmed move. */
export function MoveUndoToast() {
  const entry = useUndo((s) => s.entry);
  const clear = useUndo((s) => s.clear);
  const undoMove = useStore((s) => s.undoMove);
  // Mounted at the root: on phone tab screens, stay above the wallet dock.
  const docked = ['/', '/cigares', '/journal'].includes(usePathname());
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const [anim] = useState(() => new Animated.Value(0));
  const [bar] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!entry) return;
    anim.setValue(0);
    bar.setValue(1);
    Animated.spring(anim, { toValue: 1, friction: 8, tension: 90, useNativeDriver: native }).start();
    Animated.timing(bar, { toValue: 0, duration: UNDO_MS, easing: Easing.linear, useNativeDriver: false }).start();
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: native }).start(() => clear());
    }, UNDO_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.key]);

  if (!entry) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.undoWrap,
        { bottom: insets.bottom + (desktop ? 24 : docked ? 184 : 100) },
        { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] },
      ]}>
      <View style={styles.undoCard} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Glass radius={20} strong />
        <View style={styles.undoIcon}>
          <Icon name="check" size={16} color={colors.onGold} strokeWidth={2.2} />
        </View>
        <Text style={styles.undoText} numberOfLines={2}>{entry.text}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Annuler ce mouvement de stock"
          hitSlop={8}
          onPress={() => {
            tap();
            undoMove(entry.moveId);
            clear();
          }}
          style={({ pressed }) => [styles.undoBtn, pressed && { opacity: 0.7 }]}>
          <Icon name="undo" size={15} color={colors.gold} strokeWidth={2} />
          <Text style={styles.undoBtnText}>Annuler</Text>
        </Pressable>
        <Animated.View
          style={[styles.undoBar, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
        />
      </View>
    </Animated.View>
  );
}

/* ---------------- Sheet ---------------- */

type StepKey = 'qty' | 'reason' | 'details' | 'recap';
type LocState = 'loading' | 'ok' | 'denied' | 'unavailable' | 'removed' | 'off';

export function ConsumeSheet({
  item,
  onClose,
}: {
  item: CollectionItem | null;
  onClose: () => void;
  /** @deprecated stock is now removed by the sheet itself (store.consumeStock). Ignored. */
  onConsume?: (item: CollectionItem) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height: winH, width: winW } = useWindowDimensions();
  const desktop = useIsDesktop();
  const narrow = winW < 360;
  const currency = useStore((s) => s.settings.currency);
  const saveLocation = useStore((s) => s.settings.saveLocation);
  const consumeStock = useStore((s) => s.consumeStock);
  const setMoveLocation = useStore((s) => s.setMoveLocation);
  const moves = useStore((s) => s.moves);
  const showUndo = useUndo((s) => s.show);

  // Keep the last item while the close animation plays.
  const [cur, setCur] = useState<CollectionItem | null>(item);
  const [visible, setVisible] = useState(false);
  // Snapshot taken at opening: the steps / counts must not shift while the close animation plays.
  const live = cur;
  const stock = live ? stockOf(live) : 0;

  const [stepIdx, setStepIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<StockMoveReason | null>(null);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');
  const [who, setWho] = useState('');
  const [price, setPrice] = useState('');
  const [detailed, setDetailed] = useState(false);

  const [loc, setLoc] = useState<LocState>('loading');
  const [place, setPlace] = useState<GeoPlace | null>(null);
  const reqId = useRef(0);
  const pending = useRef<Promise<PlaceResult> | null>(null);

  const steps: StepKey[] = useMemo(() => (stock > 1 ? ['qty', 'reason', 'details', 'recap'] : ['reason', 'details', 'recap']), [stock > 1]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = steps[Math.min(stepIdx, steps.length - 1)];

  /* ---- GPS: automatic, non-blocking ---- */
  const locate = useCallback(() => {
    const id = ++reqId.current;
    setLoc('loading');
    const p = locateSession();
    pending.current = p;
    p.then((r) => {
      if (id !== reqId.current) return;
      if (r.status === 'ok') {
        setPlace(r.place);
        setLoc('ok');
      } else {
        setPlace(null);
        setLoc(r.status);
      }
    });
  }, []);
  const removePlace = () => {
    reqId.current++;
    pending.current = null;
    setPlace(null);
    setLoc('removed');
  };

  /* ---- Open / close animation ---- */
  const [progress] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (item) {
      setCur(item);
      setStepIdx(0);
      setQty(1);
      setReason(null);
      setRating(0);
      setNote('');
      setWho('');
      setPrice('');
      setDetailed(false);
      setPlace(null);
      drag.setValue(0);
      progress.setValue(0);
      setVisible(true);
      if (saveLocation) locate();
      else setLoc('off');
      requestAnimationFrame(() =>
        Animated.spring(progress, { toValue: 1, damping: 22, stiffness: 210, mass: 0.9, useNativeDriver: native }).start(),
      );
    } else if (visible) {
      animateOut();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  const animateOut = (after?: () => void) => {
    Animated.timing(progress, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => {
      setVisible(false);
      drag.setValue(0);
      after?.();
    });
  };
  const close = () => {
    reqId.current++;
    animateOut(onClose);
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 110 || g.vy > 1.1) close();
          else Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 260, useNativeDriver: native }).start();
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: native }).start(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onClose],
  );

  /* ---- Navigation ---- */
  // Direction of the last step change: « Suivant » slides the new step in from the right, back from the left.
  const [dir, setDir] = useState(0);
  const next = () => {
    setDir(1);
    setStepIdx((i) => Math.min(i + 1, steps.length - 1));
  };
  const back = () => {
    setDir(-1);
    setStepIdx((i) => Math.max(0, i - 1));
  };
  const pickQty = (n: number) => {
    tap();
    setQty(Math.max(1, Math.min(stock, n)));
    next();
  };
  const pickReason = (r: StockMoveReason) => {
    tap();
    setReason(r);
    next();
  };

  // Recent names for one-tap "À qui ?" / "Avec qui ?" suggestions.
  const suggestions = useMemo(() => {
    const field = reason === 'gifted' ? 'recipient' : 'withWho';
    const seen = new Set<string>();
    const out: string[] = [];
    for (const m of moves) {
      const v = (m[field] ?? '').trim();
      if (v && !seen.has(v.toLowerCase())) {
        seen.add(v.toLowerCase());
        out.push(v);
      }
      if (out.length >= 6) break;
    }
    return out;
  }, [moves, reason]);

  const priceNum = useMemo(() => {
    const n = parseFloat(price.replace(',', '.').replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }, [price]);

  const tasting = reason === 'smoked' || reason === 'shared';
  const n = Math.min(qty, stock || 1);

  const confirm = () => {
    if (!live || !reason) return;
    tap();
    const trimmedWho = who.trim();
    const res = consumeStock({
      itemId: live.id,
      quantity: n,
      reason,
      note: note.trim() || undefined,
      withWho: reason === 'shared' ? trimmedWho || undefined : undefined,
      recipient: reason === 'gifted' ? trimmedWho || undefined : undefined,
      price: reason === 'sold' ? priceNum : undefined,
      rating: tasting && rating ? rating : undefined,
      location: loc === 'ok' && place ? place : undefined,
      createLog: tasting && !detailed,
    });
    if (!res) return close();
    // Confirmed while still locating: attach the place when it arrives.
    if (loc === 'loading' && pending.current) {
      const mid = res.moveId;
      pending.current.then((r) => {
        if (r.status === 'ok') setMoveLocation(mid, r.place);
      });
    }
    reqId.current++;
    const title = moveTitle({ quantity: n, reason, recipient: trimmedWho, withWho: trimmedWho });
    showUndo(res.moveId, `${title} · ${live.brand} ${live.line}`);
    const goDetailed = tasting && detailed;
    const id = live.id;
    animateOut(() => {
      onClose();
      if (goDetailed) router.push({ pathname: '/log/new', params: { itemId: id, consumed: '1', moveId: res.moveId } });
    });
  };

  if (!visible || !live) return null;

  const sheetMaxH = Math.round(winH * (desktop ? 0.84 : 0.88));
  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [desktop ? 48 : winH, 0] }),
    drag,
  );
  const name = `${live.brand} ${live.line}`;
  const img = cigarImage(live.catalogId)?.src;
  const r = reason ? MOVE_REASONS[reason] : null;

  const titles: Record<StepKey, string> = {
    qty: 'Combien\u00A0?',
    reason: 'Que s’est-il passé\u00A0?',
    details: r ? detailsTitle(reason!) : 'Détails',
    recap: 'Récapitulatif',
  };

  /* ---- Step bodies ---- */
  const body = (() => {
    switch (step) {
      case 'qty':
        return (
          <View style={{ gap: spacing.lg }}>
            <View style={styles.stepper}>
              <RoundBtn icon="minus" label="Un de moins" disabled={qty <= 1} onPress={() => setQty((q) => Math.max(1, q - 1))} />
              <View style={styles.qtyCenter}>
                <Text style={styles.qtyValue} accessibilityLiveRegion="polite">{qty}</Text>
                <Text style={styles.qtyUnit}>{qty > 1 ? 'cigares' : 'cigare'}</Text>
              </View>
              <RoundBtn icon="plus" label="Un de plus" disabled={qty >= stock} onPress={() => setQty((q) => Math.min(stock, q + 1))} />
            </View>
            <View style={styles.quickRow}>
              {[1, 2, 3].filter((k) => k < stock).map((k) => (
                <QuickChip key={k} label={String(k)} selected={qty === k} onPress={() => pickQty(k)} />
              ))}
              <QuickChip label={`Tout (${stock})`} selected={qty === stock} onPress={() => pickQty(stock)} wide />
            </View>
          </View>
        );
      case 'reason':
        return (
          <View style={styles.reasonList}>
            {REASON_ORDER.map((k, i) => {
              const m = MOVE_REASONS[k];
              const on = reason === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label}. ${m.sub}`}
                  onPress={() => pickReason(k)}
                  style={({ pressed }) => [styles.reason, i < REASON_ORDER.length - 1 && styles.reasonBorder, pressed && styles.reasonPressed]}>
                  <View style={[styles.reasonIcon, on && { backgroundColor: colors.gold }]}>
                    <Icon name={m.icon} size={21} color={on ? colors.onGold : m.tint} active={on} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.reasonLabel}>{m.label}</Text>
                    <Text style={styles.reasonSub}>{m.sub}</Text>
                  </View>
                  <Icon name="chevron" size={17} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </View>
        );
      case 'details':
        return (
          <View style={{ gap: spacing.lg }}>
            {tasting && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Votre note</Text>
                <View style={{ alignItems: 'center', paddingVertical: 4 }}>
                  <Stars value={rating} size={narrow ? 30 : 34} onChange={(v) => setRating((c) => (c === v ? 0 : v))} />
                </View>
                <Text style={styles.hint}>{rating ? ratingWord(rating) : 'Touchez une étoile (facultatif)'}</Text>
              </View>
            )}
            {(reason === 'shared' || reason === 'gifted') && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>{reason === 'gifted' ? 'À qui\u00A0?' : 'Avec qui\u00A0?'}</Text>
                <TextInput
                  value={who}
                  onChangeText={setWho}
                  placeholder={reason === 'gifted' ? 'Prénom (facultatif)' : 'Marc, Julie… (facultatif)'}
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.gold}
                  style={styles.input}
                  returnKeyType="done"
                  accessibilityLabel={reason === 'gifted' ? 'À qui' : 'Avec qui'}
                />
                {suggestions.length > 0 && (
                  <View style={styles.suggest}>
                    {suggestions.map((s) => (
                      <QuickChip key={s} label={s} small selected={who.trim() === s} onPress={() => setWho(s)} />
                    ))}
                  </View>
                )}
              </View>
            )}
            {reason === 'sold' && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Prix obtenu ({currency}, total)</Text>
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  placeholder="Facultatif"
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.gold}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  accessibilityLabel="Prix obtenu"
                />
              </View>
            )}
            <View style={styles.block}>
              <Text style={styles.blockLabel}>Note</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder={notePlaceholder(reason!)}
                placeholderTextColor={colors.textFaint}
                selectionColor={colors.gold}
                multiline
                style={[styles.input, styles.inputMulti]}
                accessibilityLabel="Note"
              />
            </View>
            {tasting && (
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: detailed }}
                onPress={() => setDetailed((d) => !d)}
                style={styles.toggleRow}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.toggleLabel}>Noter en détail ensuite</Text>
                  <Text style={styles.reasonSub}>
                    {detailed ? 'La fiche complète (arômes, tirage…) s’ouvrira après confirmation' : 'Sinon, une entrée rapide est ajoutée au journal'}
                  </Text>
                </View>
                <Switch
                  value={detailed}
                  onValueChange={setDetailed}
                  trackColor={{ false: colors.surfaceHigh, true: colors.gold }}
                  thumbColor={colors.text}
                  accessibilityLabel="Noter en détail ensuite"
                />
              </Pressable>
            )}
          </View>
        );
      case 'recap':
        return (
          <View style={styles.recap}>
            <RecapRow icon={r!.icon} tint={r!.tint} label="Motif" value={moveTitle({ quantity: n, reason: reason!, recipient: who.trim(), withWho: who.trim() })} />
            {tasting && rating > 0 && (
              <RecapRow icon="star" label="Note">
                <Stars value={rating} size={15} />
              </RecapRow>
            )}
            {reason === 'sold' && priceNum != null && <RecapRow icon="coins" label="Prix" value={money(priceNum, currency)} />}
            {!!note.trim() && <RecapRow icon="journal" label="Note" value={note.trim()} />}
            {tasting && (
              <RecapRow icon="journal" label="Journal" value={detailed ? 'Fiche détaillée après confirmation' : 'Entrée rapide ajoutée'} />
            )}
            <RecapRow icon="clock" label="Quand" value={`Aujourd’hui · ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`} />
            <LocationRow state={loc} place={place} onRemove={removePlace} onRetry={locate} />
            <RecapRow
              icon="humidor"
              label="Stock"
              value={`${stock} → ${Math.max(0, stock - n)}`}
              last
            />
          </View>
        );
    }
  })();

  const footer =
    step === 'qty' ? (
      <PrimaryBtn label={`Continuer · ${qty} ${qty > 1 ? 'cigares' : 'cigare'}`} onPress={() => { tap(); next(); }} />
    ) : step === 'details' ? (
      <PrimaryBtn label="Continuer" onPress={() => { tap(); next(); }} />
    ) : step === 'recap' ? (
      <PrimaryBtn label={tasting && detailed ? `Confirmer et noter · −${n}` : `Confirmer · −${n}`} icon="check" onPress={confirm} />
    ) : null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Fermer" />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, desktop ? styles.hostDesktop : styles.hostPhone]}>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            desktop ? styles.sheetDesktop : styles.sheetPhone,
            { maxHeight: sheetMaxH, transform: [{ translateY }] },
            desktop && { opacity: progress },
          ]}>
          <Glass radius={SHEET_RADIUS} strong rim />
          {/* Header: grabber + progress + back / close (drag zone) */}
          <View {...pan.panHandlers} style={styles.head}>
            <View style={styles.grabber} />
            <View style={styles.progress}>
              {steps.map((s, i) => (
                <View key={s} style={[styles.progressSeg, i <= stepIdx && styles.progressOn]} />
              ))}
            </View>
            <View style={styles.navRow}>
              {stepIdx > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Étape précédente" hitSlop={8} onPress={() => { tap(); back(); }} style={styles.navBtn}>
                  <Icon name="chevronLeft" size={18} color={colors.text} strokeWidth={2} />
                </Pressable>
              ) : (
                <View style={styles.navSpacer} />
              )}
              <Text style={styles.stepCount}>Étape {stepIdx + 1} sur {steps.length}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Annuler" hitSlop={8} onPress={() => { tap(); close(); }} style={styles.navBtn}>
                <Icon name="close" size={16} color={colors.text} strokeWidth={2} />
              </Pressable>
            </View>
            <Text style={[styles.title, narrow && { fontSize: 21, lineHeight: 26 }]}>{titles[step]}</Text>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Cigar context (always visible) */}
            <View style={styles.cigar}>
              {img || live.photoUri ? (
                <Image source={live.photoUri ? { uri: live.photoUri } : img} style={styles.thumb} contentFit="cover" />
              ) : (
                <CigarThumb shade={live.wrapperShade} height={48} style={styles.thumb} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cigarName} numberOfLines={2}>{name}</Text>
                <Text style={styles.cigarSub} numberOfLines={1}>
                  {step === 'qty' ? `${stock} en stock` : `${n} sur ${stock} en stock`}
                </Text>
              </View>
              {step !== 'qty' && step !== 'reason' && r && winW >= 380 && (
                <View style={styles.reasonPill}>
                  <Icon name={r.icon} size={14} color={r.tint} active />
                  <Text style={styles.reasonPillText} numberOfLines={1}>{r.label.split(' ')[0]}</Text>
                </View>
              )}
            </View>
            <StaggerElement key={step} element={body} dir={dir} offset={1} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: (desktop ? 0 : insets.bottom) + spacing.lg }]}>
            {footer}
            <Pressable accessibilityRole="button" onPress={() => { tap(); close(); }} style={styles.cancel}>
              <Text style={styles.cancelText}>Annuler</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------------- Copy helpers ---------------- */

function detailsTitle(r: StockMoveReason) {
  switch (r) {
    case 'smoked':
      return 'Comment c’était\u00A0?';
    case 'shared':
      return 'Un bon moment\u00A0?';
    case 'gifted':
      return 'Un beau cadeau';
    case 'sold':
      return 'Vente ou échange';
    case 'damaged':
      return 'Que lui est-il arrivé\u00A0?';
    default:
      return 'Une précision\u00A0?';
  }
}

function notePlaceholder(r: StockMoveReason) {
  switch (r) {
    case 'smoked':
    case 'shared':
      return 'Un mot sur la dégustation (facultatif)';
    case 'gifted':
      return 'Occasion, message… (facultatif)';
    case 'damaged':
      return 'Cape fendue, trop sec, moisissure… (facultatif)';
    case 'sold':
      return 'Acheteur, échange contre… (facultatif)';
    default:
      return 'Facultatif';
  }
}

const ratingWord = (v: number) => ['', 'Décevant', 'Moyen', 'Bon', 'Très bon', 'Exceptionnel'][Math.round(v)] ?? '';

/* ---------------- Small parts ---------------- */

function RoundBtn({ icon, label, disabled, onPress }: { icon: 'minus' | 'plus'; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.round, disabled && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.94 }] }]}>
      <Icon name={icon} size={24} color={colors.gold} strokeWidth={2.2} />
    </Pressable>
  );
}

function QuickChip({
  label,
  selected,
  onPress,
  wide,
  small,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  wide?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        small ? styles.chipSmall : styles.chip,
        wide && { flexBasis: 'auto', flexGrow: 1.4, flexShrink: 0, paddingHorizontal: 14 },
        selected && styles.chipOn,
        pressed && { opacity: 0.75 },
      ]}>
      <Text style={[small ? styles.chipSmallText : styles.chipText, selected && { color: colors.onGold }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function PrimaryBtn({ label, icon, onPress }: { label: string; icon?: IconGlyph; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.primary, pressed && { opacity: 0.88 }]}>
      {icon && <Icon name={icon} size={18} color={colors.onGold} strokeWidth={2.2} />}
      <Text style={styles.primaryText} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function RecapRow({
  icon,
  tint = colors.gold,
  label,
  value,
  children,
  last,
}: {
  icon: IconGlyph;
  tint?: string;
  label: string;
  value?: string;
  children?: React.ReactNode;
  last?: boolean;
}) {
  return (
    <View style={[styles.recapRow, !last && styles.reasonBorder]}>
      <View style={styles.recapIcon}>
        <Icon name={icon} size={17} color={tint} />
      </View>
      <Text style={styles.recapLabel}>{label}</Text>
      <View style={styles.recapValueWrap}>
        {children ?? <Text style={styles.recapValue}>{value}</Text>}
      </View>
    </View>
  );
}

function LocationRow({
  state,
  place,
  onRemove,
  onRetry,
}: {
  state: LocState;
  place: GeoPlace | null;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const ok = state === 'ok' && !!place;
  const text =
    state === 'loading'
      ? 'Localisation…'
      : ok
        ? place!.label ?? `${place!.latitude.toFixed(4)}, ${place!.longitude.toFixed(4)}`
        : state === 'denied'
          ? 'Autorisation refusée'
          : state === 'off'
            ? 'Désactivé dans les Réglages'
            : state === 'removed'
              ? 'Sans lieu'
              : 'Position indisponible';
  return (
    <View style={[styles.recapRow, styles.reasonBorder]}>
      <View style={[styles.recapIcon, ok && { backgroundColor: colors.gold }]}>
        {state === 'loading' ? <ActivityIndicator size="small" color={colors.gold} /> : <Icon name="pin" size={17} color={ok ? colors.onGold : colors.gold} active={ok} />}
      </View>
      <Text style={styles.recapLabel}>Lieu</Text>
      <View style={[styles.recapValueWrap, { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }]}>
        <Text style={[styles.recapValue, !ok && { color: colors.textMuted }, { flexShrink: 1 }]} testID="consume-location">
          {text}
        </Text>
        {ok && (
          <Pressable accessibilityRole="button" accessibilityLabel="Retirer le lieu" hitSlop={10} onPress={() => { tap(); onRemove(); }} style={styles.locX}>
            <Icon name="close" size={12} color={colors.textMuted} strokeWidth={2.2} />
          </Pressable>
        )}
        {(state === 'unavailable' || state === 'removed') && (
          <Pressable accessibilityRole="button" accessibilityLabel="Localiser" hitSlop={8} onPress={() => { tap(); onRetry(); }}>
            <Text style={styles.locRetry}>Localiser</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/* ---------------- Styles ---------------- */

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(15,11,8,0.74)', ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(10px) saturate(120%)' } as object) : null) },
  hostPhone: { justifyContent: 'flex-end', alignItems: 'center' },
  hostDesktop: { justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
  sheet: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'rgba(22,17,13,0.92)',
    borderCurve: 'continuous',
    boxShadow: '0 -18px 48px rgba(0,0,0,0.5)',
  },
  sheetPhone: {
    maxWidth: 640,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
  },
  sheetDesktop: {
    maxWidth: 520,
    borderRadius: SHEET_RADIUS,
    boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
  },
  head: { paddingHorizontal: spacing.xl, paddingTop: 8, paddingBottom: spacing.sm },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 5,
    borderRadius: 3,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.28)',
    marginBottom: spacing.md,
  },
  progress: { flexDirection: 'row', gap: 6 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2, borderCurve: 'continuous', backgroundColor: 'rgba(246,236,223,0.12)' },
  progressOn: { backgroundColor: colors.gold },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246,236,223,0.09)',
  },
  navSpacer: { width: 32, height: 32 },
  stepCount: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textFaint },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.4, color: colors.text, textAlign: 'center', marginTop: spacing.sm },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollContent: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.lg },
  cigar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: 10,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.1)',
  },
  thumb: { width: 48, height: 48, borderRadius: 12, borderCurve: 'continuous', overflow: 'hidden' },
  cigarName: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.text },
  cigarSub: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  reasonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
    flexShrink: 0,
  },
  reasonPillText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text },

  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl, paddingVertical: spacing.sm },
  round: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.28)',
  },
  qtyCenter: { minWidth: 96, alignItems: 'center' },
  qtyValue: { fontFamily: fonts.display, fontSize: 56, lineHeight: 62, color: colors.text, fontVariant: ['tabular-nums'] },
  qtyUnit: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 46,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246,236,223,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.14)',
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  chipSmall: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246,236,223,0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.14)',
    maxWidth: '100%',
  },
  chipSmallText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },

  reasonList: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.1)',
    overflow: 'hidden',
  },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.md, minHeight: 58 },
  reasonPressed: { backgroundColor: 'rgba(246,236,223,0.06)' },
  reasonBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(246,236,223,0.1)' },
  reasonIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(246,236,223,0.07)',
  },
  reasonLabel: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, color: colors.text },
  reasonSub: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.textMuted },

  block: { gap: spacing.sm },
  blockLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textMuted },
  hint: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  input: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: 14,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.16)',
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  inputMulti: { minHeight: 76, textAlignVertical: 'top' },
  suggest: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
  },
  toggleLabel: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.text },

  recap: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.1)',
    paddingHorizontal: spacing.md,
  },
  recapRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 11, minHeight: 50 },
  recapIcon: { width: 30, height: 30, borderRadius: 10, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  recapLabel: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.textMuted, width: 62 },
  recapValueWrap: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  recapValue: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, color: colors.text, textAlign: 'right' },
  locX: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(246,236,223,0.1)' },
  locRetry: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },

  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  primaryText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onGold, flexShrink: 1 },
  cancel: { alignItems: 'center', justifyContent: 'center', height: 44, marginTop: 4 },
  cancelText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },

  undoWrap: { position: 'absolute', left: 12, right: 12, zIndex: 1001, alignItems: 'center' },
  undoCard: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: 'rgba(22,17,13,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(230,186,108,0.35)',
    boxShadow: '0 12px 32px rgba(0,0,0,0.45)',
  },
  undoIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold },
  undoText: { flex: 1, minWidth: 0, fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  undoBtnText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.gold },
  undoBar: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: colors.gold },
});
