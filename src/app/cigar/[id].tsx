import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogCard, Rail, StrengthMeter, browse, compact } from '@/components/discover';
import { CinemaHero, HeroBack } from '@/components/cinema-hero';
import { MoreToggle } from '@/components/more-toggle';
import { FavButton } from '@/components/fav-button';
import { StockBadge } from '@/components/stock-badge';
import { WalletPill } from '@/components/wallet-pill';
import {
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  Glass,
  IconButton,
  Row,
  Screen,
  SectionHeader,
  Stars,
  T,
  TopBar,
  tap,
  type IconName,
} from '@/components/ui';
import { CATALOG, catalogById } from '@/data/catalog';
import { strengthGroup } from '@/data/browse';
import { pickPhotos } from '@/lib/photos';
import { adjectives, brandHistory, ratingHistogram, specs } from '@/data/cigar-facts';
import { cigarImage } from '@/data/cigar-images';
import { estimateMinutes, minutesLabel } from '@/data/recommend';
import { money, relativeDays } from '@/lib/format';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

/** Height of the floating action bar (without the safe-area inset). */
const BAR_H = 76;

const NO_PHOTOS: string[] = [];

export default function CigarDetail() {
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  const compactBar = winW < 400;
  const { id } = useLocalSearchParams<{ id: string }>();
  const cigar = catalogById(id);

  const currency = useStore((s) => s.settings.currency);
  const isFav = useStore((s) => !!id && s.lists.favorites.includes(id));
  const isWish = useStore((s) => !!id && s.lists.wishlist.includes(id));
  const toggleList = useStore((s) => s.toggleList);
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [moreSpecs, setMoreSpecs] = useState(false);
  const [more, setMore] = useState(false);
  const catalogPhotos = useStore((st) => st.catalogPhotos?.[id]) ?? NO_PHOTOS;
  const setCatalogPhotos = useStore((st) => st.setCatalogPhotos);

  const owned = useMemo(() => {
    const mine = items.filter((i) => i.catalogId === id);
    const lots = mine.flatMap((i) => i.lots);
    const qty = lots.reduce((n, l) => n + l.quantity, 0);
    const paid = qty > 0 ? lots.reduce((n, l) => n + l.pricePaid * l.quantity, 0) / qty : null;
    return { first: mine.find((i) => stockOf(i) > 0) ?? mine[0], count: mine.reduce((n, i) => n + stockOf(i), 0), paid };
  }, [items, id]);

  const myLogs = useMemo(
    () => logs.filter((l) => l.catalogId === id).sort((a, b) => b.smokedAt.localeCompare(a.smokedAt)),
    [logs, id],
  );
  const myStats = useMemo(() => {
    if (!myLogs.length) return null;
    const avg = myLogs.reduce((n, l) => n + l.overall, 0) / myLogs.length;
    const timed = myLogs.filter((l) => l.durationMin);
    const dur = timed.length ? Math.round(timed.reduce((n, l) => n + (l.durationMin ?? 0), 0) / timed.length) : null;
    const note = myLogs.find((l) => l.notes?.trim())?.notes?.trim();
    return { avg, dur, note };
  }, [myLogs]);

  const similar = useMemo(() => {
    if (!cigar) return [];
    return CATALOG.filter((c) => c.id !== cigar.id)
      .map((c) => ({ c, shared: c.flavors.filter((f) => cigar.flavors.includes(f)).length, same: c.strength === cigar.strength }))
      .filter((x) => x.same || x.shared >= 2)
      .sort((a, b) => b.shared + (b.same ? 1 : 0) - (a.shared + (a.same ? 1 : 0)) || b.c.rating - a.c.rating)
      .slice(0, 8)
      .map((x) => x.c);
  }, [cigar]);

  const facts = useMemo(
    () =>
      cigar
        ? { hist: ratingHistogram(cigar.rating, cigar.ratingCount), adj: adjectives(cigar), spec: specs(cigar), history: brandHistory(cigar.brand) }
        : null,
    [cigar],
  );

  if (!cigar || !facts) {
    return (
      <Screen header={<TopBar title="Cigare" onBack={goBack} />}>
        <EmptyState
          icon="help-circle"
          title="Cigare introuvable"
          body="Ce cigare n’existe pas ou plus dans le catalogue."
          action="Parcourir le catalogue"
          onAction={() => router.replace({ pathname: '/discover', params: { all: '1' } })}
        />
      </Screen>
    );
  }

  const name = `${cigar.brand} ${cigar.line}`;
  const minutes = estimateMinutes(cigar.vitola, cigar.lengthIn, cigar.ringGauge);
  const lengthMm = Math.round(cigar.lengthIn * 25.4);
  const ringMm = ((cigar.ringGauge / 64) * 25.4).toFixed(1).replace('.', ',');
  const shade = wrapperColors[cigar.wrapperShade] ?? colors.surfaceHigh;
  const maxShare = Math.max(...facts.hist.map((h) => h.share));

  const share = async () => {
    const message = `${name} — ${cigar.vitola}, ${lengthMm} mm × ${cigar.ringGauge}. Noté ${cigar.rating.toFixed(1)}/5 sur Vitola.`;
    try {
      if (Platform.OS === 'web') {
        const nav = (globalThis as { navigator?: Navigator }).navigator;
        const url = (globalThis as { location?: Location }).location?.href;
        if (nav?.share) {
          await nav.share({ title: name, text: message, url });
        } else if (nav?.clipboard) {
          await nav.clipboard.writeText(url ? `${message} ${url}` : message);
          setShareNote('Lien copié dans le presse-papiers');
          setTimeout(() => setShareNote(null), 2500);
        }
        return;
      }
      await Share.share({ message, title: name });
    } catch {
      // user cancelled or unsupported: nothing to do
    }
  };

  const photo = cigarImage(cigar.id);
  // Catalog prices are public prices in their own currency (US MSRP in USD, Cuban in EUR).
  const priceCurrency = cigar.currency ?? currency;
  const priceHint = cigar.currency && cigar.currency !== currency ? (cigar.currency === 'USD' ? 'Prix public indicatif (US)' : 'Prix France') : null;

  // Already in the cave: add a lot to that card (no duplicate), and log from its stock.
  const addToCave = () =>
    router.push({ pathname: '/item/new', params: owned.first ? { catalogId: cigar.id, restock: owned.first.id } : { catalogId: cigar.id } });
  const rate = () =>
    router.push({
      pathname: '/log/new',
      params: owned.first && stockOf(owned.first) > 0 ? { itemId: owned.first.id } : { catalogId: cigar.id },
    });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen fullBleed overlay={<HeroBack onPress={goBack} />} contentStyle={{ paddingBottom: BAR_H + insets.bottom + spacing.xxl }}>
        <CinemaHero
          images={[
            ...(photo
              ? [{ key: 'catalog', src: photo.src, credit: { author: photo.author, license: photo.license, sourceUrl: photo.sourceUrl, brand: photo.kind === 'brand' } }]
              : []),
            ...catalogPhotos.map((uri) => ({ key: uri, src: { uri }, mine: true })),
          ]}
          shade={cigar.wrapperShade}
          title={[cigar.brand, cigar.line]}
          description={cigar.description}
          caption={[cigar.vitola, cigar.country, cigar.strength].join(' · ')}
          onAddPhotos={async () => {
            const uris = await pickPhotos();
            if (uris.length) setCatalogPhotos(cigar.id, [...catalogPhotos, ...uris]);
          }}
          onRemovePhoto={(key) => setCatalogPhotos(cigar.id, catalogPhotos.filter((u) => u !== key))}
          topRight={
            <>
              <WalletPill variant={winW < 380 ? 'compact' : undefined} size={44} />
              {owned.first && <StockBadge item={owned.first} corner={false} />}
            </>
          }
          side={
            <>
              <FavButton catalogId={cigar.id} corner={false} size={44} />
              <IconButton icon="share-outline" label="Partager" onPress={share} />
            </>
          }
        />
        <View style={styles.underHero}>
          <View style={styles.metaRow}>
            <Stars value={cigar.rating} size={16} />
            <Text style={styles.ratingNum}>{cigar.rating.toFixed(2).replace('.', ',')}</Text>
            <T variant="small">({compact(cigar.ratingCount)})</T>
          </View>
        </View>

        {shareNote && (
          <View style={{ marginTop: spacing.md }}>
            <Banner icon="checkmark-circle" tone="success" text={shareNote} />
          </View>
        )}

        {/* Price */}
        <Card style={styles.price}>
          <T variant="caption">Prix indicatif</T>
          <View style={styles.priceLine}>
            <Text style={styles.priceValue}>{money(cigar.priceSingle, priceCurrency)}</Text>
            <T variant="small">/ unité</T>
            {cigar.priceBox != null && cigar.boxCount != null && (
              <>
                <Text style={styles.priceDot}>·</Text>
                <Text style={styles.priceBox}>{money(cigar.priceBox, priceCurrency)}</Text>
                <T variant="small">/ boîte de {cigar.boxCount}</T>
              </>
            )}
          </View>
          {priceHint && <T variant="small">{priceHint}</T>}
        </Card>

        <View style={styles.pills}>
          <Pill icon="resize" text={`${lengthMm} mm × ${cigar.ringGauge}`} onPress={() => browse({ vitola: cigar.vitola })} />
          <Pill icon="time-outline" text={minutesLabel(minutes)} />
          <Pill icon="flame-outline" text={cigar.strength} onPress={() => browse({ strength: strengthGroup(cigar.strength) })} />
        </View>

        {owned.count > 0 && owned.first && (
          <Pressable
            style={{ marginTop: spacing.md }}
            onPress={() => {
              tap();
              router.push({ pathname: '/item/[id]', params: { id: owned.first!.id } });
            }}>
            <Banner icon="archive" tone="success" text={`Vous en avez ${owned.count} dans votre cave — voir`} />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: isWish }}
          onPress={() => {
            tap();
            toggleList('wishlist', cigar.id);
          }}
          style={({ pressed }) => [styles.wish, isWish && styles.wishOn, pressed && { opacity: 0.8 }]}>
          <Ionicons name={isWish ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.gold} />
          <View style={{ flex: 1 }}>
            <T variant="label">Liste d’envies</T>
            <T variant="small">{isWish ? 'Ajouté à vos envies' : 'Gardez-le en tête pour un prochain achat'}</T>
          </View>
          <View style={[styles.toggle, isWish && styles.toggleOn]}>
            <View style={[styles.knob, isWish && styles.knobOn]} />
          </View>
        </Pressable>

        {/* My tastings */}
        <SectionHeader title="Mes dégustations" action={myLogs.length ? 'Noter encore' : undefined} onAction={rate} />
        {myLogs.length === 0 && owned.paid == null ? (
          <Card onPress={rate} style={styles.logRow}>
            <Ionicons name="star-outline" size={20} color={colors.gold} />
            <View style={{ flex: 1 }}>
              <T variant="label">Pas encore dégusté</T>
              <T variant="small" style={{ marginTop: 2 }}>Touchez ici pour noter votre première dégustation.</T>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Card>
        ) : (
          <Card style={{ gap: spacing.md }}>
            <View style={styles.statsRow}>
              <Stat label="Prix payé" value={owned.paid != null ? money(owned.paid, currency) : '—'} />
              <Stat label="Séances" value={String(myLogs.length)} />
              <Stat label="Durée moy." value={myStats?.dur ? `${myStats.dur} min` : '—'} />
              <Stat label="Ma note" value={myStats ? `${myStats.avg.toFixed(1).replace('.', ',')}/5` : '—'} />
            </View>
            {myStats?.note && (
              <View style={styles.note}>
                <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.gold} />
                <T variant="small" style={{ flex: 1, color: colors.text }} numberOfLines={3}>« {myStats.note} »</T>
              </View>
            )}
            {myLogs.slice(0, 3).map((l) => (
              <Pressable
                key={l.id}
                onPress={() => router.push({ pathname: '/log/[id]', params: { id: l.id } })}
                style={({ pressed }) => [styles.logLine, pressed && { opacity: 0.7 }]}>
                <Stars value={l.overall} size={13} />
                <T variant="small" style={{ flex: 1, minWidth: 0 }} numberOfLines={2}>
                  {relativeDays(l.smokedAt)}
                  {l.durationMin ? ` · ${l.durationMin} min` : ''}
                  {l.location?.label ? ` · ${l.location.label}` : ''}
                </T>
                <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
              </Pressable>
            ))}
            {myLogs.length === 0 && <Button label="Noter ma première dégustation" icon="star-outline" variant="secondary" size="sm" onPress={rate} />}
          </Card>
        )}

        {/* Flavor profile */}
        <SectionHeader title="Profil aromatique" />
        <View style={styles.wrap}>
          {cigar.flavors.map((f) => (
            <Chip key={f} label={f} onPress={() => browse({ flavor: f })} />
          ))}
        </View>

        <MoreToggle open={more} onToggle={() => setMore((o) => !o)} />
        {more && (
          <>
        {/* Specs */}
        <SectionHeader title="Spécifications" />
        <Card style={{ paddingVertical: spacing.xs }}>
          <View style={styles.specRow}>
            <Ionicons name="pricetag-outline" size={19} color={colors.gold} />
            <Text style={[styles.specLabel, { flex: 0 }]}>Ligne</Text>
            <Text style={[styles.specValue, { flex: 1, maxWidth: undefined }]} numberOfLines={2}>{cigar.line}</Text>
          </View>
          <Row icon="earth-outline" label="Origine" value={cigar.country} onPress={() => browse({ country: cigar.country })} />
          <Pressable onPress={() => browse({ shade: cigar.wrapperShade })} style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <View style={styles.specRow}>
              <Ionicons name="color-filter-outline" size={19} color={colors.gold} />
              <Text style={styles.specLabel}>Couleur de cape</Text>
              <View style={[styles.swatch, { backgroundColor: shade }]} />
              <Text style={styles.specValue} numberOfLines={1}>{cigar.wrapperShade}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
            </View>
          </Pressable>
          <View style={[styles.specRow, { flexDirection: 'column', alignItems: 'stretch', gap: spacing.sm }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Ionicons name="flame-outline" size={19} color={colors.gold} />
              <Text style={styles.specLabel}>Force</Text>
              <Text style={styles.specValue}>{cigar.strength}</Text>
            </View>
            <StrengthMeter strength={cigar.strength} />
          </View>
          <Row icon="hand-left-outline" label="Type de roulage" value={facts.spec.rolling} />
          <Row icon="square-outline" label="Section" value={facts.spec.section} />
          <Row icon="shapes-outline" label="Forme" value={`${cigar.vitola} · ${facts.spec.shape}`} onPress={() => browse({ vitola: cigar.vitola })} />
          <Row icon="ellipse-outline" label="Diamètre" value={`${cigar.ringGauge} (${ringMm} mm)`} />
          <Row icon="resize-outline" label="Longueur" value={`${lengthMm} mm (${cigar.lengthIn}")`} last={!moreSpecs} />
          {moreSpecs && (
            <>
              <Row icon="leaf" label="Cape" value={cigar.wrapper} />
              <Row icon="layers-outline" label="Sous-cape" value={cigar.binder} />
              <Row icon="albums-outline" label="Tripe" value={cigar.filler} last />
            </>
          )}
        </Card>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tap();
            setMoreSpecs((v) => !v);
          }}
          style={styles.more}>
          <Text style={styles.moreText}>{moreSpecs ? 'Moins de détails' : 'Cape, sous-cape et tripe'}</Text>
          <Ionicons name={moreSpecs ? 'chevron-up' : 'chevron-down'} size={15} color={colors.gold} />
        </Pressable>

        <SectionHeader title="Description" />
        <T variant="body" style={{ color: colors.textMuted }}>{cigar.description}</T>

        {/* Community ratings */}
        <SectionHeader title="Notes des utilisateurs" />
        <Card style={styles.ratings}>
          <View style={styles.bigRating}>
            <Text style={styles.bigNum}>{cigar.rating.toFixed(2).replace('.', ',')}</Text>
            <T variant="small">/ 5</T>
            <Stars value={cigar.rating} size={13} />
            <T variant="small" style={{ marginTop: 2 }}>{compact(cigar.ratingCount)}</T>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            {facts.hist.map((h) => (
              <View key={h.stars} style={styles.histRow} accessibilityLabel={`${h.stars} étoiles : ${h.count} avis`}>
                <Text style={styles.histLabel}>{h.stars}</Text>
                <Ionicons name="star" size={10} color={colors.gold} />
                <View style={styles.histTrack}>
                  <View style={[styles.histFill, { width: `${Math.max(2, (h.share / maxShare) * 100)}%` }]} />
                </View>
                <Text style={styles.histCount}>{h.count}</Text>
              </View>
            ))}
          </View>
        </Card>

        <SectionHeader title="Adjectifs les plus cités" />
        <View style={styles.wrap}>
          {facts.adj.map((a) => (
            <View key={a.word} style={styles.adj}>
              <Text style={styles.adjText}>{a.word}</Text>
              <Text style={styles.adjCount}>{a.count}</Text>
            </View>
          ))}
        </View>
        <Button
          label="Cigares similaires"
          icon="git-compare-outline"
          variant="secondary"
          style={{ marginTop: spacing.md }}
          onPress={() => browse({ strength: strengthGroup(cigar.strength), sort: 'rating' })}
        />

        {cigar.pairings && cigar.pairings.length > 0 && (
          <>
            <SectionHeader title="Accords" />
            <View style={styles.wrap}>
              {cigar.pairings.map((p) => (
                <Chip key={p} label={p} icon="wine-outline" />
              ))}
            </View>
          </>
        )}

          </>
        )}

        {similar.length > 0 && (
          <>
            <SectionHeader title="Cigares similaires" action="Tout voir" onAction={() => browse({ strength: strengthGroup(cigar.strength) })} />
            <Rail>
              {similar.map((c) => (
                <CatalogCard key={c.id} cigar={c} currency={currency} replace />
              ))}
            </Rail>
          </>
        )}

        {more && (
          <>
        {facts.history && (
          <>
            <SectionHeader title="Histoire de la marque" />
            <Card style={{ gap: spacing.sm }}>
              <T variant="label">{cigar.brand}</T>
              <T variant="body" style={{ color: colors.textMuted }}>{facts.history}</T>
              <Pressable onPress={() => browse({ q: cigar.brand })} style={styles.brandLink}>
                <Text style={styles.moreText}>Tous les cigares {cigar.brand}</Text>
                <Ionicons name="arrow-forward" size={14} color={colors.gold} />
              </Pressable>
            </Card>
          </>
        )}
          </>
        )}
      </Screen>

      {/* Floating glass action bar: the main actions are always one tap away. */}
      <View pointerEvents="box-none" style={[styles.barWrap, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.bar}>
          <Glass radius={radius.xl} strong />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            accessibilityState={{ selected: isFav }}
            onPress={() => {
              tap();
              toggleList('favorites', cigar.id);
            }}
            style={({ pressed }) => [styles.favBtn, isFav && styles.favBtnOn, pressed && { opacity: 0.8 }]}>
            <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={22} color={isFav ? colors.onGold : colors.gold} />
          </Pressable>
          {compactBar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Noter"
              onPress={() => {
                tap();
                rate();
              }}
              style={({ pressed }) => [styles.favBtn, { backgroundColor: colors.surfaceHigh }, pressed && { opacity: 0.8 }]}>
              <Ionicons name="star-outline" size={21} color={colors.text} />
            </Pressable>
          ) : (
            <Button label="Noter" icon="star-outline" variant="secondary" style={styles.rateBtn} onPress={rate} />
          )}
          <Button
            label={winW < 340 ? 'Ajouter' : owned.first ? (winW < 440 ? `Ajouter encore (${owned.count})` : `Ajouter au stock (${owned.count})`) : 'Ajouter à ma cave'}
            icon="add"
            style={styles.addBtn}
            onPress={addToCave}
          />
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
      <T variant="small" style={{ fontSize: 11 }}>{label}</T>
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function Pill({ icon, text, onPress }: { icon: IconName; text: string; onPress?: () => void }) {
  const inner = (
    <>
      <Ionicons name={icon} size={13} color={colors.gold} />
      <Text style={styles.pillText}>{text}</Text>
      {onPress && <Ionicons name="chevron-forward" size={11} color={colors.goldDeep} />}
    </>
  );
  if (!onPress) return <View style={styles.pill}>{inner}</View>;
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [styles.pill, pressed && { opacity: 0.75 }]}>
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  barWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: spacing.md },
  bar: {
    width: '100%',
    maxWidth: 720,
    height: BAR_H - spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.xl, borderCurve: 'continuous',
    overflow: 'hidden',
    boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
  },
  rateBtn: { flexShrink: 0, paddingHorizontal: 14 },
  addBtn: { flex: 1, paddingHorizontal: 10 },
  favBtn: {
    width: 46,
    height: 46,
    borderRadius: 23, borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  favBtnOn: { backgroundColor: colors.gold },
  underHero: { gap: spacing.xs, marginTop: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  ratingNum: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.goldSoft,
  },
  pillText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.gold },
  price: { marginTop: spacing.lg, gap: 4 },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  priceValue: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.gold },
  priceBox: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.text },
  priceDot: { fontFamily: fonts.bold, fontSize: 16, color: colors.textFaint, marginHorizontal: 2 },
  wish: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    marginTop: spacing.md,
    borderRadius: radius.lg, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  wishOn: { borderColor: colors.goldDeep },
  toggle: { width: 44, height: 26, borderRadius: 13, borderCurve: 'continuous', backgroundColor: colors.surfaceHigh, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.gold },
  knob: { width: 20, height: 20, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.textMuted },
  knobOn: { backgroundColor: colors.onGold, alignSelf: 'flex-end' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statValue: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.gold },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', backgroundColor: colors.goldSoft, padding: spacing.md, borderRadius: radius.md, borderCurve: 'continuous' },
  logLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 6 },
  logRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  specRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  specLabel: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  specValue: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, maxWidth: '55%', textAlign: 'right' },
  swatch: { width: 14, height: 14, borderRadius: 7, borderCurve: 'continuous', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: spacing.md },
  moreText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
  ratings: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  bigRating: { alignItems: 'center', gap: 2, minWidth: 92 },
  bigNum: { fontFamily: fonts.display, fontSize: 38, lineHeight: 44, color: colors.text },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  histLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted, width: 10, textAlign: 'right' },
  histTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  histFill: { height: '100%', borderRadius: 4, backgroundColor: colors.gold },
  histCount: { fontFamily: fonts.medium, fontSize: 10, color: colors.textFaint, minWidth: 34, textAlign: 'right' },
  adj: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  adjText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  adjCount: { fontFamily: fonts.medium, fontSize: 10, color: colors.gold },
  brandLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
