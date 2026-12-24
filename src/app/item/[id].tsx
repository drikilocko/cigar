import { Ionicons } from '@expo/vector-icons';
import { openCigar } from '@/components/discover';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';

import { ChipGroup, Field, Stepper, confirmAction, formStyles, parseNum, todayISO } from '@/components/cellar/form';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Row,
  Screen,
  SectionHeader,
  StatTile,
  Stars,
  T,
  TopBar,
} from '@/components/ui';
import { ConsumeSheet, MOVE_REASONS, moveTitle } from '@/components/cellar/consume-sheet';
import { CinemaHero, HeroBack } from '@/components/cinema-hero';
import { MoreToggle } from '@/components/more-toggle';
import { pickPhotos } from '@/lib/photos';
import { WalletPill } from '@/components/wallet-pill';
import { FavButton } from '@/components/fav-button';
import { Icon } from '@/components/icons';
import { StockBadge } from '@/components/stock-badge';
import { catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { ALERT_META, alertState } from '@/lib/alerts';
import { money, shortDate } from '@/lib/format';
import { daysResting, stockOf, useStore, valueOf } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import { STRENGTHS, VITOLAS, WRAPPER_SHADES, type CollectionItem, type Strength, type Vitola, type WrapperShade } from '@/types';

export default function ItemDetail() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const item = useStore((s) => s.items.find((i) => i.id === id));
  const allLogs = useStore((s) => s.logs);
  const allMoves = useStore((s) => s.moves);
  const undoMove = useStore((s) => s.undoMove);
  const [consume, setConsume] = useState<CollectionItem | null>(null);
  const humidors = useStore((s) => s.humidors);
  const currency = useStore((s) => s.settings.currency);
  const updateItem = useStore((s) => s.updateItem);
  const removeItem = useStore((s) => s.removeItem);
  const addLot = useStore((s) => s.addLot);
  const updateLot = useStore((s) => s.updateLot);
  const removeLot = useStore((s) => s.removeLot);
  const setStockAlert = useStore((s) => s.setStockAlert);
  const muteStockAlert = useStore((s) => s.muteStockAlert);
  const removeStockAlert = useStore((s) => s.removeStockAlert);
  const defaultThreshold = useStore((s) => s.settings.defaultAlertThreshold ?? 2);

  const [editing, setEditing] = useState(false);
  const winWidth = useWindowDimensions().width;
  const [draftNotes, setDraftNotes] = useState('');
  const [draftStrength, setDraftStrength] = useState<Strength>('Moyenne');
  const [draftBrand, setDraftBrand] = useState('');
  const [draftLine, setDraftLine] = useState('');
  const [draftCountry, setDraftCountry] = useState('');
  const [draftVitola, setDraftVitola] = useState<Vitola>('Robusto');
  const [draftShade, setDraftShade] = useState<WrapperShade>('Colorado');
  const [editLotId, setEditLotId] = useState<string | null>(null);
  const [editLotQty, setEditLotQty] = useState(0);
  const [editLotPrice, setEditLotPrice] = useState('');
  const [more, setMore] = useState(false);
  const [humidorPicker, setHumidorPicker] = useState(false);
  const [heroPicker, setHeroPicker] = useState(false);
  const [draftPrice, setDraftPrice] = useState('');
  const [lotOpen, setLotOpen] = useState(false);
  const [lotQty, setLotQty] = useState(5);
  const [lotPrice, setLotPrice] = useState('');

  const logs = useMemo(() => allLogs.filter((l) => l.itemId === id), [allLogs, id]);
  const moves = useMemo(
    () => allMoves.filter((m) => m.itemId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allMoves, id],
  );
  // Pencil in the cave list opens this screen with ?edit=1 → land directly in edit mode.
  const autoEdit = useRef(edit === '1');
  useEffect(() => {
    if (!autoEdit.current || !item) return;
    autoEdit.current = false;
    setDraftNotes(item.notes ?? '');
    setDraftStrength(item.strength);
    setDraftBrand(item.brand);
    setDraftLine(item.line);
    setDraftCountry(item.country);
    setDraftVitola(item.vitola);
    setDraftShade(item.wrapperShade);
    setDraftPrice(lastPriceStr(item));
    setEditing(true);
  }, [item]);
  const backToCellar = () => (router.canGoBack() ? router.back() : router.replace('/cellar'));

  const derived = useMemo(() => {
    if (!item) return null;
    const lots = [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
    const bought = item.lots.reduce((n, l) => n + l.quantity, 0);
    const avgPrice = item.lots.length ? item.lots.reduce((n, l) => n + l.pricePaid, 0) / item.lots.length : 0;
    const firstPurchase = item.lots.length ? [...item.lots].sort((a, b) => a.purchasedAt.localeCompare(b.purchasedAt))[0].purchasedAt : undefined;
    const avg = logs.length ? logs.reduce((n, l) => n + l.overall, 0) / logs.length : 0;
    return { lots, bought, avgPrice, firstPurchase, avg, stock: stockOf(item), value: valueOf(item), days: daysResting(item) };
  }, [item, logs]);

  if (!item || !derived) {
    return (
      <Screen header={<TopBar title="Cigare" onBack={backToCellar} />}>
        <EmptyState
          icon="help-circle-outline"
          title="Cigare introuvable"
          body="Il a peut-être été supprimé de votre cave."
          action="Retour à ma cave"
          onAction={() => router.replace('/cellar')}
        />
      </Screen>
    );
  }

  const humidor = humidors.find((h) => h.id === item.humidorId);
  const { stock, days } = derived;

  const startEdit = () => {
    setDraftNotes(item.notes ?? '');
    setDraftStrength(item.strength);
    setDraftBrand(item.brand);
    setDraftLine(item.line);
    setDraftCountry(item.country);
    setDraftVitola(item.vitola);
    setDraftShade(item.wrapperShade);
    setDraftPrice(lastPriceStr(item));
    setEditing(true);
  };

  const onDelete = () =>
    confirmAction('Supprimer ce cigare ?', `${item.brand} ${item.line} sera retiré de votre cave. Vos dégustations seront conservées.`, 'Supprimer', () => {
      removeItem(item.id);
      if (router.canGoBack()) router.back();
      else router.replace('/cellar');
    });


  const onResetClock = () =>
    confirmAction('Remettre l’horloge à zéro ?', 'Le temps de repos repartira d’aujourd’hui.', 'Réinitialiser', () =>
      updateItem(item.id, { restingSince: todayISO() }),
    );

  const priceNum = parseNum(lotPrice);
  const saveLot = () => {
    addLot(item.id, { quantity: lotQty, pricePaid: Number.isFinite(priceNum) ? priceNum : 0, purchasedAt: todayISO() });
    setLotOpen(false);
    setLotQty(5);
    setLotPrice('');
  };

  /** Humidor chips (used in the hero and in Détails). */
  const renderHumidorPicker = (done: () => void) => (
    <View style={styles.picker}>
      <Chip
        label="Aucun"
        selected={!item.humidorId}
        onPress={() => {
          updateItem(item.id, { humidorId: undefined });
          done();
        }}
      />
      {humidors.map((h) => (
        <Chip
          key={h.id}
          label={h.name}
          icon="cube-outline"
          selected={item.humidorId === h.id}
          onPress={() => {
            updateItem(item.id, { humidorId: h.id });
            done();
          }}
        />
      ))}
      <Chip label="Nouvel humidor" icon="add" onPress={() => router.push({ pathname: '/humidor/new', params: { assignItemId: item.id } })} />
    </View>
  );

  const cat = item.catalogId ? catalogById(item.catalogId) : undefined;
  const photo = cigarImage(item.catalogId);
  return (
    <Screen fullBleed overlay={<HeroBack onPress={backToCellar} />}>
      {/* Hero */}
      <CinemaHero
        images={[
          ...(item.photoUri
            ? [{ key: item.photoUri, src: { uri: item.photoUri }, mine: true }]
            : photo
              ? [{ key: 'catalog', src: photo.src, credit: { author: photo.author, license: photo.license, sourceUrl: photo.sourceUrl, brand: photo.kind === 'brand' } }]
              : []),
          ...(item.photos ?? []).map((uri) => ({ key: uri, src: { uri }, mine: true })),
        ]}
        shade={item.wrapperShade}
        title={[item.brand, item.line]}
        description={item.notes || cat?.description}
        caption={[item.vitola, item.country, `${stock} en cave`].join(' · ')}
        onAddPhotos={async () => {
          const uris = await pickPhotos();
          if (!uris.length) return;
          if (item.photoUri) updateItem(item.id, { photos: [...(item.photos ?? []), ...uris] });
          else updateItem(item.id, { photoUri: uris[0], photos: [...(item.photos ?? []), ...uris.slice(1)] });
        }}
        onRemovePhoto={(key) => {
          const rest = item.photos ?? [];
          if (key === item.photoUri) updateItem(item.id, { photoUri: rest[0], photos: rest.slice(1) });
          else updateItem(item.id, { photos: rest.filter((u) => u !== key) });
        }}
        onMakeMain={(key) => {
          const rest = (item.photos ?? []).filter((u) => u !== key);
          updateItem(item.id, { photoUri: key, photos: item.photoUri ? [item.photoUri, ...rest] : rest });
        }}
        topRight={
          <>
            <WalletPill variant={winWidth < 380 ? 'compact' : undefined} size={44} />
            <StockBadge item={item} corner={false} />
          </>
        }
        side={
          <>
            <FavButton catalogId={item.catalogId} corner={false} size={44} />
            <IconButton icon={editing ? 'close' : 'create-outline'} label={editing ? 'Fermer l’édition' : 'Modifier'} onPress={editing ? () => setEditing(false) : startEdit} />
            <IconButton icon="trash-outline" tone="danger" label="Supprimer" onPress={onDelete} />
          </>
        }
      />

      <View style={styles.chips}>
        <Chip label={item.wrapperShade} color={wrapperColors[item.wrapperShade]} />
        <Chip label={item.vitola} icon="resize-outline" />
        <Chip label={item.country} icon="earth-outline" />
        <Chip label={item.strength} icon="flame-outline" />
        <Chip
          label={humidor?.name ?? 'Ranger dans un humidor'}
          icon="cube-outline"
          selected={heroPicker}
          onPress={() => setHeroPicker((o) => !o)}
        />
      </View>
      {heroPicker && <View style={{ marginTop: spacing.md }}>{renderHumidorPicker(() => setHeroPicker(false))}</View>}

      {stock === 1 && (
        <View style={{ marginTop: spacing.lg }}>
          <Banner icon="alert-circle" tone="info" text="Dernier exemplaire — pensez à réapprovisionner." />
        </View>
      )}
      {stock === 0 && (
        <View style={{ marginTop: spacing.lg }}>
          <Banner icon="close-circle" tone="warning" text="Épuisé — plus aucun cigare en stock." />
        </View>
      )}

      {editing && (
        <Card style={{ marginTop: spacing.lg, gap: spacing.lg }}>
          <T variant="h3">Modifier</T>
          <Field label="Marque" value={draftBrand} onChangeText={setDraftBrand} placeholder="ex. Padrón" />
          <Field label="Ligne / modèle" value={draftLine} onChangeText={setDraftLine} placeholder="ex. 1964 Anniversary" />
          <Field label="Pays" value={draftCountry} onChangeText={setDraftCountry} placeholder="ex. Nicaragua" />
          <ChipGroup label="Format">
            {VITOLAS.map((v) => (
              <Chip key={v} label={v} selected={draftVitola === v} onPress={() => setDraftVitola(v)} />
            ))}
          </ChipGroup>
          <ChipGroup label="Cape">
            {WRAPPER_SHADES.map((w) => (
              <Chip key={w} label={w} color={wrapperColors[w]} selected={draftShade === w} onPress={() => setDraftShade(w)} />
            ))}
          </ChipGroup>
          <ChipGroup label="Force">
            {STRENGTHS.map((s) => (
              <Chip key={s} label={s} selected={draftStrength === s} onPress={() => setDraftStrength(s)} />
            ))}
          </ChipGroup>
          {item.lots.length > 0 && (
            <Field
              label={`Prix payé / pièce, dernier achat (${currency})`}
              value={draftPrice}
              onChangeText={setDraftPrice}
              keyboardType="decimal-pad"
              placeholder="ex. 12,50"
            />
          )}
          <Field label="Notes" value={draftNotes} onChangeText={setDraftNotes} multiline placeholder="Provenance, occasion, impressions…" />
          <View style={formStyles.actions}>
            <Button label="Annuler" variant="secondary" onPress={() => setEditing(false)} style={formStyles.actionShort} />
            <Button
              label="Enregistrer"
              icon="checkmark"
              disabled={!draftBrand.trim()}
              onPress={() => {
                updateItem(item.id, {
                  brand: draftBrand.trim(),
                  line: draftLine.trim(),
                  country: draftCountry.trim(),
                  vitola: draftVitola,
                  wrapperShade: draftShade,
                  strength: draftStrength,
                  notes: draftNotes.trim() || undefined,
                });
                const last = [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
                const p = parseNum(draftPrice);
                if (last && Number.isFinite(p) && p >= 0 && p !== last.pricePaid) updateLot(item.id, last.id, { pricePaid: p });
                setEditing(false);
              }}
              style={formStyles.actionLong}
            />
          </View>
        </Card>
      )}

      <Button
        label="Noter une dégustation"
        icon="flame"
        size="lg"
        disabled={stock === 0}
        onPress={() => router.push({ pathname: '/log/new', params: { itemId: item.id } })}
        style={{ marginTop: spacing.xl }}
      />
      <View style={styles.quickActions}>
        <Button
          label="Racheter"
          icon={winWidth < 400 ? undefined : 'bag-add-outline'}
          variant="secondary"
          onPress={() => router.push({ pathname: '/item/new', params: { restock: item.id } })}
          style={{ flex: 1 }}
        />
        <Button
          label="Retirer"
          icon={winWidth < 400 ? undefined : 'remove-circle-outline'}
          variant="secondary"
          disabled={stock === 0}
          onPress={() => setConsume(item)}
          style={{ flex: 1 }}
        />
      </View>

      {/* Aging clock */}
      <Card style={[styles.clock, { marginTop: spacing.lg }]}>
        <View style={styles.clockIcon}>
          <Ionicons name="hourglass-outline" size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="caption" style={{ color: colors.goldDeep }}>Horloge de repos</T>
          <Text style={styles.clockValue}>
            {days} jour{days > 1 ? 's' : ''}
          </Text>
          <T variant="small">
            depuis le {shortDate(item.restingSince)}
            {days >= 30 ? ' · prêt à déguster' : ` · prêt dans ${30 - days} j`}
          </T>
        </View>
        <IconButton icon="refresh" label="Remettre à zéro" onPress={onResetClock} />
      </Card>

      {/* Stock alert (create / threshold / pause / delete) */}
      <SectionHeader title="Alerte de stock" />
      {(() => {
        const alert = item.stockAlert;
        if (!alert) {
          return (
            <Card style={styles.alertCard}>
              <View style={styles.alertHead}>
                <View style={styles.alertIcon}>
                  <Ionicons name="notifications-outline" size={20} color={colors.gold} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="label">Aucune alerte</T>
                  <T variant="small">Soyez prévenu quand il ne reste que quelques cigares.</T>
                </View>
              </View>
              <Button label="Créer une alerte" icon="notifications" variant="secondary" onPress={() => setStockAlert(item.id, defaultThreshold)} />
            </Card>
          );
        }
        const st = alertState(item);
        const meta = ALERT_META[st];
        const hot = st === 'low' || st === 'out';
        return (
          <Card style={[styles.alertCard, hot && { borderColor: meta.bg }]}>
            <View style={styles.alertHead}>
              <View style={[styles.alertIcon, hot && { backgroundColor: meta.bg }]}>
                <Ionicons
                  name={st === 'muted' ? 'notifications-off-outline' : 'notifications'}
                  size={20}
                  color={hot ? meta.fg : st === 'ok' ? colors.success : colors.textMuted}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="label">
                  {st === 'out' ? 'Épuisé' : st === 'low' ? 'Stock bas' : st === 'muted' ? 'Alerte en pause' : 'Stock surveillé'}
                </T>
                <T variant="small">
                  Alerte quand il reste {alert.threshold} cigare{alert.threshold > 1 ? 's' : ''} ou moins · {stock} en stock
                </T>
              </View>
            </View>
            <View style={styles.alertRow}>
              <T variant="caption" style={{ flexShrink: 1, minWidth: 0 }}>Seuil</T>
              <Stepper value={alert.threshold} min={1} max={99} onChange={(v) => setStockAlert(item.id, v)} />
            </View>
            <View style={styles.alertRow}>
              <T variant="label" style={{ flex: 1, minWidth: 0 }}>En pause</T>
              <Switch
                value={!!alert.muted}
                onValueChange={(v) => muteStockAlert(item.id, v)}
                trackColor={{ false: colors.surfaceHigh, true: colors.gold }}
                thumbColor={colors.text}
                accessibilityLabel="Mettre l’alerte en pause"
              />
            </View>
            <Button
              label="Supprimer l’alerte"
              icon="trash-outline"
              variant="ghost"
              onPress={() =>
                confirmAction('Supprimer l’alerte ?', `Vous ne serez plus prévenu pour ${item.brand} ${item.line}.`, 'Supprimer', () =>
                  removeStockAlert(item.id),
                )
              }
            />
          </Card>
        );
      })()}

      {/* Stats */}
      {/* Small phones: the money value gets its own full-width tile instead of being cut ("80,…"). */}
      {(() => {
        const valueStr = money(derived.value, currency);
        const stackValue = winWidth < 420 || valueStr.length > 9;
        const value = <StatTile label="Valeur" value={valueStr} />;
        return (
          <>
            <View style={styles.stats}>
              <StatTile label="En stock" value={String(stock)} />
              <StatTile label="Note moy." value={logs.length ? derived.avg.toFixed(1).replace('.', ',') : '—'} />
              {!stackValue && value}
            </View>
            {stackValue && <View style={[styles.stats, { marginTop: spacing.sm }]}>{value}</View>}
          </>
        );
      })()}

      <MoreToggle open={more} onToggle={() => setMore((o) => !o)} label="Voir plus : détails, ajouts, historique" />
      {more && (
        <>
      {/* Details */}
      <SectionHeader title="Détails" />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        <Row icon="earth-outline" label="Pays" value={item.country} />
        <Row icon="flame-outline" label="Force" value={item.strength} />
        <Row icon="cube-outline" label="Humidor" value={humidor?.name ?? 'Aucun'} onPress={() => setHumidorPicker((o) => !o)} />
        {humidorPicker && renderHumidorPicker(() => setHumidorPicker(false))}
        <Row icon="pricetag-outline" label="Prix moyen" value={derived.avgPrice ? `${money(derived.avgPrice, currency)} / pièce` : '—'} />
        <Row icon="calendar-outline" label="Ajouté le" value={derived.firstPurchase ? shortDate(derived.firstPurchase) : '—'} last={!item.notes} />
        {item.notes && (
          <View style={{ paddingVertical: spacing.md }}>
            <T variant="caption">Notes</T>
            <T variant="bodyMuted" style={{ marginTop: 4 }}>{item.notes}</T>
          </View>
        )}
      </Card>

      {/* Lots */}
      <SectionHeader title={`Ajouts au stock (${item.lots.length})`} action={lotOpen ? undefined : 'Ajouter du stock'} onAction={() => setLotOpen(true)} />
      {lotOpen && (
        <Card style={{ gap: spacing.lg, marginBottom: spacing.md }}>
          <T variant="h3">Ajouter du stock</T>
          <View style={{ gap: spacing.sm }}>
            <T variant="caption">Quantité</T>
            <Stepper value={lotQty} onChange={setLotQty} />
          </View>
          <Field
            label={`Prix / pièce (${currency}, facultatif)`}
            value={lotPrice}
            onChangeText={setLotPrice}
            keyboardType="decimal-pad"
            placeholder="0"
            hint={`Ajouté aujourd’hui · ${shortDate(todayISO())}`}
          />
          <View style={formStyles.actions}>
            <Button label="Annuler" variant="secondary" onPress={() => setLotOpen(false)} style={formStyles.actionShort} />
            <Button label="Ajouter" icon="add" onPress={saveLot} style={formStyles.actionShort} />
          </View>
        </Card>
      )}
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        {derived.lots.length === 0 ? (
          <View style={{ paddingVertical: spacing.lg }}>
            <T variant="bodyMuted">Aucun ajout enregistré.</T>
          </View>
        ) : (
          derived.lots.map((l, i) =>
            editLotId === l.id ? (
              <View key={l.id} style={[{ gap: spacing.md, paddingVertical: spacing.md }, i < derived.lots.length - 1 && styles.lotBorder]}>
                <T variant="label">Ajout du {shortDate(l.purchasedAt)}</T>
                <View style={{ gap: spacing.sm }}>
                  <T variant="caption">Quantité restante</T>
                  <Stepper value={editLotQty} onChange={setEditLotQty} min={0} />
                </View>
                <Field label={`Prix / pièce (${currency}, facultatif)`} value={editLotPrice} onChangeText={setEditLotPrice} keyboardType="decimal-pad" />
                <View style={formStyles.actions}>
                  <IconButton
                    icon="trash-outline"
                    tone="danger"
                    label="Supprimer cet ajout"
                    size={48}
                    onPress={() =>
                      confirmAction('Supprimer cet ajout ?', 'Ces cigares seront retirés du stock.', 'Supprimer', () => {
                        removeLot(item.id, l.id);
                        setEditLotId(null);
                      })
                    }
                  />
                  <Button label="Annuler" variant="secondary" onPress={() => setEditLotId(null)} style={formStyles.actionShort} />
                  <Button
                    label="OK"
                    icon="checkmark"
                    onPress={() => {
                      const p = parseNum(editLotPrice);
                      updateLot(item.id, l.id, { quantity: editLotQty, pricePaid: Number.isFinite(p) ? p : l.pricePaid });
                      setEditLotId(null);
                    }}
                    style={formStyles.actionShort}
                  />
                </View>
              </View>
            ) : (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              accessibilityLabel="Modifier le lot"
              onPress={() => {
                setEditLotId(l.id);
                setEditLotQty(l.quantity);
                setEditLotPrice(String(l.pricePaid).replace('.', ','));
              }}
              style={({ pressed }) => [styles.lot, i < derived.lots.length - 1 && styles.lotBorder, pressed && { opacity: 0.7 }]}>
              <View style={[styles.lotQty, l.quantity === 0 && { backgroundColor: colors.surfaceHigh }]}>
                <Text style={[styles.lotQtyText, l.quantity === 0 && { color: colors.textFaint }]}>×{l.quantity}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="label">{shortDate(l.purchasedAt)}</T>
                <T variant="small">
                  {money(l.pricePaid, currency)} / pièce{l.shop ? ` · ${l.shop}` : ''}
                </T>
              </View>
              {l.quantity === 0 && <T variant="small">vide</T>}
              <Ionicons name="create-outline" size={16} color={colors.textFaint} />
            </Pressable>
            ),
          )
        )}
      </Card>

      {/* Stock exits (− in the cave → "Que s'est-il passé ?") */}
      <SectionHeader
        title={`Mouvements de stock${moves.length ? ` (${moves.length})` : ''}`}
        action={stock > 0 ? 'Retirer du stock' : undefined}
        onAction={() => setConsume(item)}
      />
      <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
        {moves.length === 0 ? (
          <View style={{ paddingVertical: spacing.lg }}>
            <T variant="bodyMuted">Aucune sortie enregistrée. Utilisez « − » sur la carte pour retirer des cigares.</T>
          </View>
        ) : (
          moves.map((m, i) => {
            const meta = MOVE_REASONS[m.reason];
            const extra = [m.price != null ? money(m.price, currency) : '', m.note ?? ''].filter(Boolean).join(' · ');
            return (
              <View key={m.id} style={[styles.lot, i < moves.length - 1 && styles.lotBorder]}>
                <View style={styles.moveIcon}>
                  <Icon name={meta.icon} size={18} color={meta.tint} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 }}>
                    <T variant="label">{moveTitle(m)}</T>
                    {!!m.rating && <Stars value={m.rating} size={12} />}
                  </View>
                  <T variant="small" numberOfLines={1}>
                    {shortDate(m.createdAt)} · {new Date(m.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </T>
                  {!!extra && <T variant="small" numberOfLines={2}>{extra}</T>}
                  {m.location?.label && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="location" size={12} color={colors.textFaint} />
                      <T variant="small" numberOfLines={1} style={{ color: colors.textFaint, flexShrink: 1 }}>{m.location.label}</T>
                    </View>
                  )}
                </View>
                <IconButton
                  icon="arrow-undo-outline"
                  label="Annuler ce mouvement"
                  size={36}
                  onPress={() =>
                    confirmAction(
                      'Annuler ce mouvement ?',
                      m.reason === 'added'
                        ? `${m.quantity} cigare${m.quantity > 1 ? 's' : ''} ${m.quantity > 1 ? 'seront retirés' : 'sera retiré'} du stock.`
                        : `${m.quantity} cigare${m.quantity > 1 ? 's' : ''} ${m.quantity > 1 ? 'seront remis' : 'sera remis'} en stock${m.logId ? ' et l’entrée du journal liée sera supprimée' : ''}.`,
                      'Annuler le mouvement',
                      () => undoMove(m.id),
                    )
                  }
                />
              </View>
            );
          })
        )}
      </Card>

      {/* Smoke history */}
      <SectionHeader title="Historique de dégustation" />
      {logs.length === 0 ? (
        <Card onPress={stock > 0 ? () => router.push({ pathname: '/log/new', params: { itemId: item.id } }) : undefined}>
          <T variant="label">Pas encore dégusté</T>
          <T variant="small" style={{ marginTop: 4 }}>
            {stock > 0 ? 'Appuyez ici pour noter votre première dégustation.' : 'Ajoutez un lot pour pouvoir le déguster.'}
          </T>
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {logs.map((l) => (
            <Card key={l.id} style={styles.logRow} onPress={() => router.push({ pathname: '/log/[id]', params: { id: l.id } })}>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 }}>
                  <T variant="label">{shortDate(l.smokedAt)}</T>
                  <Stars value={l.overall} size={13} />
                </View>
                {l.notes ? (
                  <T variant="small" numberOfLines={2}>{l.notes}</T>
                ) : null}
                {l.location?.label && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="location" size={12} color={colors.textFaint} />
                    <T variant="small" numberOfLines={1} style={{ color: colors.textFaint, flexShrink: 1 }}>{l.location.label}</T>
                  </View>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
            </Card>
          ))}
        </View>
      )}

      {item.catalogId && (
        <Button
          label="Voir la fiche catalogue"
          icon="book-outline"
          variant="ghost"
          onPress={() => openCigar(item.catalogId!)}
          style={{ marginTop: spacing.xl }}
        />
      )}
      <ConsumeSheet item={consume} onClose={() => setConsume(null)} />
        </>
      )}
    </Screen>
  );
}

/** Unit price of the most recent purchase, as editable text ("12,5"). */
function lastPriceStr(item: CollectionItem) {
  const last = [...item.lots].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))[0];
  return last ? String(last.pricePaid).replace('.', ',') : '';
}

const styles = StyleSheet.create({
  photoBtn: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(14,13,12,0.75)',
    borderRadius: radius.pill, borderCurve: 'continuous',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  photoText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  line: { fontFamily: fonts.displayItalic, fontSize: 18, color: colors.textMuted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  clock: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: '#211B14', borderColor: '#3A2E1E' },
  clockIcon: { width: 46, height: 46, borderRadius: 23, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  clockValue: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.gold },
  alertCard: { gap: spacing.md },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  alertIcon: { width: 40, height: 40, borderRadius: 20, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  alertRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  picker: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingBottom: spacing.md },
  lot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  lotBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  lotQty: { minWidth: 44, height: 32, borderRadius: radius.pill, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  lotQtyText: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  quickActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  moveIcon: { width: 38, height: 38, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
