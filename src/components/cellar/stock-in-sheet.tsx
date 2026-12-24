/**
 * "Entrée de stock" bottom sheet — opened by the « + » of any card (cave and catalogue).
 * Mirror of the « − » ConsumeSheet: same iPhone sheet (continuous corners, grabber, drag-down
 * to dismiss), same spring, same per-element stagger and direction slide between steps:
 *   1. Combien ?            (stepper + 1 / 2 / 5 / 10 / « Boîte de N ») — or « Ajouter 1 sans détails »
 *   2. D'où viennent-ils ?  (Achat, Cadeau reçu, Échange, Retour / correction, Autre)
 *   3. Détails              (prix prérempli, boutique, de la part de, date, humidor — all optional)
 *   4. Récapitulatif        → Confirmer · +N (one store action: new lot + 'added' move → history + wallet)
 * Lazy user: the last reason / shop are remembered and preselected; a long-press on the card « + »
 * (or « Ajouter 1 sans détails » on step 1) adds one cigar right away with those defaults.
 * Not-owned catalogue cigar: the same sheet in « Ajouter à ma cave » mode creates the item.
 */
import { StaggerElement } from '@/components/ui/stagger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { moveTitle, showMoveUndo } from '@/components/cellar/consume-sheet';
import { STOCK_IN_ORDER, STOCK_IN_REASONS } from '@/components/cellar/stock-in-reasons';
import { Icon, type IconGlyph } from '@/components/icons';
import { CigarThumb, Glass, tap } from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { money } from '@/lib/format';
import { useIsDesktop } from '@/lib/layout';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CatalogCigar, CollectionItem, StockInReason } from '@/types';

const native = Platform.OS !== 'web';
const SHEET_RADIUS = 30;
const MAX_QTY = 999;

/* ---------------- Global opener (one host at the root) ---------------- */

type Target = { item?: CollectionItem; catalogId?: string };
const useStockIn = create<{ target: Target | null }>(() => ({ target: null }));

/** Open the « + » sheet for a cave item, or for a catalogue cigar (creates the item on confirm). */
export const openStockIn = (t: Target) => useStockIn.setState({ target: { ...t } });

/** Remembered between uses (lazy user): last reason and shop. One tiny store, read once from disk. */
type Last = { reason: StockInReason; shop?: string };
const LAST_KEY = 'vitola:stock-in:last';
const useLast = create<Last>(() => ({ reason: 'bought' }));
let lastLoaded = false;
function loadLast() {
  if (lastLoaded || (Platform.OS === 'web' && typeof window === 'undefined')) return;
  lastLoaded = true;
  AsyncStorage.getItem(LAST_KEY)
    .then((raw) => {
      if (raw) useLast.setState(JSON.parse(raw) as Last, true);
    })
    .catch(() => {});
}
function saveLast(l: Last) {
  useLast.setState(l, true);
  AsyncStorage.setItem(LAST_KEY, JSON.stringify(l)).catch(() => {});
}

/** Mounted once in the root layout. */
export function StockInHost() {
  useEffect(loadLast, []);
  const target = useStockIn((s) => s.target);
  return <StockInSheet target={target} onClose={() => useStockIn.setState({ target: null })} />;
}

/* ---------------- Helpers ---------------- */

const lastLot = (item?: CollectionItem) => (item ? [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0] : undefined);

/** Default price per cigar: last price paid for this item, else the catalogue price. */
function defaultUnit(item?: CollectionItem, cat?: CatalogCigar) {
  const l = lastLot(item);
  if (l && l.pricePaid > 0) return l.pricePaid;
  return cat?.priceSingle ?? 0;
}

const fmtNum = (n: number) => (n ? String(Math.round(n * 100) / 100).replace('.', ',') : '');
const parseNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

type When = 'today' | 'yesterday' | 'week';
const WHEN: { key: When; label: string }[] = [
  { key: 'today', label: 'Aujourd’hui' },
  { key: 'yesterday', label: 'Hier' },
  { key: 'week', label: 'Il y a 1 sem.' },
];
function whenISO(w: When) {
  const d = new Date();
  if (w === 'yesterday') d.setDate(d.getDate() - 1);
  if (w === 'week') d.setDate(d.getDate() - 7);
  return d.toISOString();
}

/** Long-press on a card « + »: add one right away with the remembered reason / shop and the usual price. */
export function quickStockIn(target: Target) {
  loadLast();
  const last = useLast.getState();
  const item = target.item;
  const cat = catalogById(item?.catalogId ?? target.catalogId);
  if (!item && !cat) return;
  const res = useStore.getState().stockIn({
    itemId: item?.id,
    newItem: item ? undefined : identityOf(cat!),
    quantity: 1,
    reason: last.reason,
    unitPrice: defaultUnit(item, cat),
    shop: last.reason === 'bought' ? last.shop ?? lastLot(item)?.shop : undefined,
  });
  if (!res) return;
  const name = item ? `${item.brand} ${item.line}` : `${cat!.brand} ${cat!.line}`;
  showMoveUndo(res.moveId, `+1 · ${name} ajouté au stock`);
}

function identityOf(c: CatalogCigar): Omit<CollectionItem, 'id' | 'createdAt' | 'lots' | 'restingSince'> {
  return { catalogId: c.id, brand: c.brand, line: c.line, vitola: c.vitola, country: c.country, wrapperShade: c.wrapperShade, strength: c.strength };
}

/* ---------------- Sheet ---------------- */

type StepKey = 'qty' | 'reason' | 'details' | 'recap';
const STEPS: StepKey[] = ['qty', 'reason', 'details', 'recap'];

export function StockInSheet({ target, onClose }: { target: Target | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height: winH, width: winW } = useWindowDimensions();
  const desktop = useIsDesktop();
  const narrow = winW < 360;
  const currency = useStore((s) => s.settings.currency);
  const humidors = useStore((s) => s.humidors);
  const moves = useStore((s) => s.moves);
  const items = useStore((s) => s.items);
  const stockIn = useStore((s) => s.stockIn);
  const last = useLast();

  // Keep the last target while the close animation plays.
  const [cur, setCur] = useState<Target | null>(target);
  const [visible, setVisible] = useState(false);
  // Live item (the card may have been opened from a stale snapshot).
  const item = cur?.item ? items.find((i) => i.id === cur.item!.id) ?? cur.item : undefined;
  const cat = catalogById(item?.catalogId ?? cur?.catalogId);
  const creating = !item;
  const stock = item ? stockOf(item) : 0;

  const [stepIdx, setStepIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState<StockInReason>('bought');
  const [price, setPrice] = useState('');
  const [shop, setShop] = useState('');
  const [from, setFrom] = useState('');
  const [note, setNote] = useState('');
  const [when, setWhen] = useState<When>('today');
  const [humidorId, setHumidorId] = useState<string | undefined>(undefined);

  const step = STEPS[stepIdx];

  /* ---- Open / close animation ---- */
  const [progress] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (target) {
      setCur(target);
      const it = target.item;
      const c = catalogById(it?.catalogId ?? target.catalogId);
      setStepIdx(0);
      setDir(0);
      setQty(1);
      setReason(last.reason);
      setPrice(fmtNum(defaultUnit(it, c)));
      setShop(last.shop ?? lastLot(it)?.shop ?? '');
      setFrom('');
      setNote('');
      setWhen('today');
      setHumidorId(it?.humidorId ?? humidors[0]?.id);
      drag.setValue(0);
      progress.setValue(0);
      setVisible(true);
      requestAnimationFrame(() =>
        Animated.spring(progress, { toValue: 1, damping: 22, stiffness: 210, mass: 0.9, useNativeDriver: native }).start(),
      );
    } else if (visible) {
      animateOut();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const animateOut = (after?: () => void) => {
    Animated.timing(progress, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => {
      setVisible(false);
      drag.setValue(0);
      after?.();
    });
  };
  const close = () => animateOut(onClose);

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
  const [dir, setDir] = useState(0);
  const next = () => {
    setDir(1);
    setStepIdx((i) => Math.min(i + 1, STEPS.length - 1));
  };
  const back = () => {
    setDir(-1);
    setStepIdx((i) => Math.max(0, i - 1));
  };
  const box = cat?.boxCount && cat.boxCount > 1 ? cat.boxCount : 0;
  const pickQty = (n: number) => {
    tap();
    setQty(Math.max(1, Math.min(MAX_QTY, n)));
    // A full box: the per-cigar box price when the catalogue knows it (and the user did not type another one).
    if (box && n === box && cat?.priceBox && price === fmtNum(defaultUnit(item, cat))) setPrice(fmtNum(cat.priceBox / box));
    next();
  };
  const pickReason = (r: StockInReason) => {
    tap();
    setReason(r);
    next();
  };

  // Recent names / shops for one-tap suggestions.
  const people = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const m of moves) {
      for (const v of [m.from, m.recipient, m.withWho]) {
        const t = (v ?? '').trim();
        if (t && !seen.has(t.toLowerCase())) {
          seen.add(t.toLowerCase());
          out.push(t);
        }
      }
      if (out.length >= 6) break;
    }
    return out.slice(0, 6);
  }, [moves]);
  const shops = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    const add = (v?: string) => {
      const t = (v ?? '').trim();
      if (t && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        out.push(t);
      }
    };
    add(last.shop);
    for (const l of [...(item?.lots ?? [])].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))) add(l.shop);
    for (const m of moves) add(m.shop);
    return out.slice(0, 5);
  }, [moves, item, last.shop]);

  const unit = parseNum(price) ?? 0;
  const total = Math.round(unit * qty * 100) / 100;
  const personal = reason === 'gift' || reason === 'trade';

  const commit = (opts: { quick?: boolean } = {}) => {
    if (!cur || (!item && !cat)) return close();
    tap();
    const q = opts.quick ? 1 : qty;
    const r: StockInReason = opts.quick ? last.reason : reason;
    const res = stockIn({
      itemId: item?.id,
      newItem: item ? undefined : identityOf(cat!),
      quantity: q,
      reason: r,
      unitPrice: opts.quick ? defaultUnit(item, cat) : unit,
      shop: r === 'bought' ? (opts.quick ? last.shop ?? lastLot(item)?.shop : shop.trim()) || undefined : undefined,
      from: !opts.quick && personal ? from.trim() || undefined : undefined,
      note: !opts.quick ? note.trim() || undefined : undefined,
      at: opts.quick ? undefined : when === 'today' ? undefined : whenISO(when),
      humidorId: humidors.length > 0 && (creating || humidors.length > 1) ? humidorId : undefined,
    });
    if (!res) return close();
    if (!opts.quick) saveLast({ reason: r, shop: r === 'bought' ? shop.trim() || undefined : last.shop });
    const title = moveTitle({ quantity: q, reason: 'added', inReason: r, shop: r === 'bought' ? shop.trim() : undefined, from: from.trim() });
    showMoveUndo(res.moveId, `${title} · ${name}`);
    animateOut(onClose);
  };

  if (!visible || !cur || (!item && !cat)) return null;

  const sheetMaxH = Math.round(winH * (desktop ? 0.84 : 0.88));
  const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [desktop ? 48 : winH, 0] }), drag);
  const name = item ? `${item.brand} ${item.line}` : `${cat!.brand} ${cat!.line}`;
  const img = cigarImage(item?.catalogId ?? cat?.id)?.src;
  const r = STOCK_IN_REASONS[reason];
  const humidorName = humidors.find((h) => h.id === humidorId)?.name;
  const showHumidors = humidors.length > 1 || (creating && humidors.length === 1);

  const titles: Record<StepKey, string> = {
    qty: creating ? 'Combien en ajoutez-vous\u00A0?' : 'Combien\u00A0?',
    reason: 'D’où viennent-ils\u00A0?',
    details: detailsTitle(reason),
    recap: 'Récapitulatif',
  };

  const chips = [1, 2, 5, 10].filter((k) => k !== box);

  /* ---- Step bodies ---- */
  const body = (() => {
    switch (step) {
      case 'qty':
        return (
          <View style={{ gap: spacing.lg }}>
            <View style={styles.stepper}>
              <RoundBtn icon="minus" label="Un de moins" disabled={qty <= 1} onPress={() => setQty((q) => Math.max(1, q - 1))} />
              <View style={styles.qtyCenter}>
                <Text style={styles.qtyValue} accessibilityLiveRegion="polite" testID="stockin-qty">{qty}</Text>
                <Text style={styles.qtyUnit}>{qty > 1 ? 'cigares' : 'cigare'}</Text>
              </View>
              <RoundBtn icon="plus" label="Un de plus" disabled={qty >= MAX_QTY} onPress={() => setQty((q) => Math.min(MAX_QTY, q + 1))} />
            </View>
            <View style={styles.quickRow}>
              {chips.map((k) => (
                <QuickChip key={k} label={String(k)} selected={qty === k} onPress={() => pickQty(k)} />
              ))}
            </View>
            {box > 0 && <QuickChip label={`Boîte de ${box}`} selected={qty === box} onPress={() => pickQty(box)} wide />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ajouter 1 sans détails, ${STOCK_IN_REASONS[last.reason].label}`}
              accessibilityHint="Aussi possible par un appui long sur le « + » de la carte"
              onPress={() => commit({ quick: true })}
              style={({ pressed }) => [styles.quick, pressed && { opacity: 0.75 }]}>
              <View style={styles.quickIcon}>
                <Icon name="plus" size={16} color={colors.gold} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.quickLabel}>Ajouter 1 sans détails</Text>
                <Text style={styles.reasonSub} numberOfLines={2}>
                  {STOCK_IN_REASONS[last.reason].label}
                  {defaultUnit(item, cat) > 0 ? ` · ${money(defaultUnit(item, cat), currency)}` : ''}
                </Text>
              </View>
            </Pressable>
          </View>
        );
      case 'reason':
        return (
          <View style={styles.reasonList}>
            {STOCK_IN_ORDER.map((k, i) => {
              const m = STOCK_IN_REASONS[k];
              const on = reason === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.label}. ${m.sub}`}
                  onPress={() => pickReason(k)}
                  style={({ pressed }) => [styles.reason, i < STOCK_IN_ORDER.length - 1 && styles.reasonBorder, pressed && styles.reasonPressed]}>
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
            <View style={styles.block}>
              <Text style={styles.blockLabel}>
                {reason === 'bought' ? `Prix par cigare (${currency})` : `Valeur estimée par cigare (${currency})`}
              </Text>
              <TextInput
                value={price}
                onChangeText={setPrice}
                placeholder="0"
                placeholderTextColor={colors.textFaint}
                selectionColor={colors.gold}
                keyboardType="decimal-pad"
                style={styles.input}
                accessibilityLabel={reason === 'bought' ? 'Prix par cigare' : 'Valeur estimée par cigare'}
              />
              {qty > 1 && unit > 0 && <Text style={styles.hintLeft}>Total · {money(total, currency)} pour {qty}</Text>}
            </View>
            {reason === 'bought' && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Boutique ou vendeur</Text>
                <TextInput
                  value={shop}
                  onChangeText={setShop}
                  placeholder="Facultatif"
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.gold}
                  style={styles.input}
                  returnKeyType="done"
                  accessibilityLabel="Boutique ou vendeur"
                />
                {shops.length > 0 && (
                  <View style={styles.suggest}>
                    {shops.map((s) => (
                      <QuickChip key={s} label={s} small selected={shop.trim() === s} onPress={() => setShop(s)} />
                    ))}
                  </View>
                )}
              </View>
            )}
            {personal && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>{reason === 'gift' ? 'De la part de' : 'Avec qui\u00A0?'}</Text>
                <TextInput
                  value={from}
                  onChangeText={setFrom}
                  placeholder="Prénom (facultatif)"
                  placeholderTextColor={colors.textFaint}
                  selectionColor={colors.gold}
                  style={styles.input}
                  returnKeyType="done"
                  accessibilityLabel={reason === 'gift' ? 'De la part de' : 'Échange avec'}
                />
                {people.length > 0 && (
                  <View style={styles.suggest}>
                    {people.map((s) => (
                      <QuickChip key={s} label={s} small selected={from.trim() === s} onPress={() => setFrom(s)} />
                    ))}
                  </View>
                )}
              </View>
            )}
            <View style={styles.block}>
              <Text style={styles.blockLabel}>{reason === 'bought' ? 'Acheté' : 'Reçu'}</Text>
              <View style={styles.suggest}>
                {WHEN.map((w) => (
                  <QuickChip key={w.key} label={w.label} small selected={when === w.key} onPress={() => setWhen(w.key)} />
                ))}
              </View>
            </View>
            {showHumidors && (
              <View style={styles.block}>
                <Text style={styles.blockLabel}>Rangé dans</Text>
                <View style={styles.suggest}>
                  {humidors.map((h) => (
                    <QuickChip key={h.id} label={h.name} small selected={humidorId === h.id} onPress={() => setHumidorId(h.id)} />
                  ))}
                </View>
              </View>
            )}
            <View style={styles.block}>
              <Text style={styles.blockLabel}>Note</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder={notePlaceholder(reason)}
                placeholderTextColor={colors.textFaint}
                selectionColor={colors.gold}
                multiline
                style={[styles.input, styles.inputMulti]}
                accessibilityLabel="Note"
              />
            </View>
          </View>
        );
      case 'recap':
        return (
          <View style={styles.recap}>
            <RecapRow
              icon={r.icon}
              tint={r.tint}
              label="Motif"
              value={moveTitle({ quantity: qty, reason: 'added', inReason: reason, shop: reason === 'bought' ? shop.trim() : undefined, from: from.trim() })}
            />
            {unit > 0 && (
              <RecapRow icon="coins" label="Prix" value={qty > 1 ? `${money(unit, currency)} × ${qty} = ${money(total, currency)}` : money(unit, currency)} />
            )}
            {!!note.trim() && <RecapRow icon="journal" label="Note" value={note.trim()} />}
            <RecapRow icon="clock" label="Quand" value={WHEN.find((w) => w.key === when)!.label} />
            {showHumidors && humidorName && <RecapRow icon="humidor" label="Humidor" value={humidorName} />}
            <RecapRow icon="wallet" label="Valeur cave" value={unit > 0 ? `+${money(total, currency)}` : 'Sans valeur'} />
            <RecapRow icon="cigar" label="Stock" value={creating ? `Nouveau · ${qty}` : `${stock} → ${stock + qty}`} last />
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
      <PrimaryBtn label={`Confirmer · +${qty}`} icon="check" onPress={() => commit()} />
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
          testID="stockin-sheet"
          style={[
            styles.sheet,
            desktop ? styles.sheetDesktop : styles.sheetPhone,
            { maxHeight: sheetMaxH, transform: [{ translateY }] },
            desktop && { opacity: progress },
          ]}>
          <Glass radius={SHEET_RADIUS} strong rim />
          <View {...pan.panHandlers} style={styles.head}>
            <View style={styles.grabber} />
            <View style={styles.progress}>
              {STEPS.map((s, i) => (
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
              <Text style={styles.stepCount}>
                {creating ? 'Ajouter à ma cave' : 'Entrée de stock'} · {stepIdx + 1}/{STEPS.length}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Annuler" hitSlop={8} onPress={() => { tap(); close(); }} style={styles.navBtn}>
                <Icon name="close" size={16} color={colors.text} strokeWidth={2} />
              </Pressable>
            </View>
            <Text style={[styles.title, narrow && { fontSize: 21, lineHeight: 26 }]}>{titles[step]}</Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.cigar}>
              {img || item?.photoUri ? (
                <Image source={item?.photoUri ? { uri: item.photoUri } : img} style={styles.thumb} contentFit="cover" />
              ) : (
                <CigarThumb shade={item?.wrapperShade ?? cat!.wrapperShade} height={48} style={styles.thumb} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cigarName} numberOfLines={2}>{name}</Text>
                <Text style={styles.cigarSub} numberOfLines={1}>
                  {creating ? 'Pas encore dans votre cave' : step === 'qty' ? `${stock} en stock` : `${stock} → ${stock + qty} en stock`}
                </Text>
              </View>
              {step !== 'qty' && step !== 'reason' && winW >= 380 && (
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

function detailsTitle(r: StockInReason) {
  switch (r) {
    case 'bought':
      return 'Votre achat';
    case 'gift':
      return 'Un beau cadeau';
    case 'trade':
      return 'Un échange';
    case 'correction':
      return 'Correction d’inventaire';
    default:
      return 'Une précision\u00A0?';
  }
}

function notePlaceholder(r: StockInReason) {
  switch (r) {
    case 'bought':
      return 'Boîte, promo, millésime… (facultatif)';
    case 'gift':
      return 'Occasion, message… (facultatif)';
    case 'trade':
      return 'Échangé contre… (facultatif)';
    case 'correction':
      return 'Retrouvé dans l’humidor… (facultatif)';
    default:
      return 'Facultatif';
  }
}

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

function QuickChip({ label, selected, onPress, wide, small }: { label: string; selected?: boolean; onPress: () => void; wide?: boolean; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [small ? styles.chipSmall : styles.chip, wide && styles.chipWide, selected && styles.chipOn, pressed && { opacity: 0.75 }]}>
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

function RecapRow({ icon, tint = colors.gold, label, value, last }: { icon: IconGlyph; tint?: string; label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.recapRow, !last && styles.reasonBorder]}>
      <View style={styles.recapIcon}>
        <Icon name={icon} size={17} color={tint} />
      </View>
      <Text style={styles.recapLabel}>{label}</Text>
      <View style={styles.recapValueWrap}>
        <Text style={styles.recapValue}>{value}</Text>
      </View>
    </View>
  );
}

/* ---------------- Styles (same language as the consume sheet) ---------------- */

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.72)', ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(10px) saturate(120%)' } as object) : null) },
  hostPhone: { justifyContent: 'flex-end', alignItems: 'center' },
  hostDesktop: { justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
  sheet: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'rgba(22,17,13,0.92)',
    borderCurve: 'continuous',
    boxShadow: '0 -18px 48px rgba(0,0,0,0.5)',
  },
  sheetPhone: { maxWidth: 640, borderTopLeftRadius: SHEET_RADIUS, borderTopRightRadius: SHEET_RADIUS },
  sheetDesktop: { maxWidth: 520, borderRadius: SHEET_RADIUS, boxShadow: '0 30px 80px rgba(0,0,0,0.6)' },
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
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm },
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
  stepCount: { flexShrink: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textFaint },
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
  chipWide: { flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' },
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
  quick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(246,236,223,0.05)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(230,186,108,0.22)',
  },
  quickIcon: { width: 32, height: 32, borderRadius: 11, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  quickLabel: { fontFamily: fonts.semibold, fontSize: 14.5, color: colors.text },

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
  hintLeft: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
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
});
