import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CatalogCard, ConsumeHost, Rail, StrengthMeter, browse, compact } from '@/components/discover';
import { CinemaHero, HeroBack } from '@/components/cinema-hero';
import { MoreToggle } from '@/components/more-toggle';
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

const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'explore' } }));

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
          onAction={() => router.replace({ pathname: '/cigares', params: { view: 'explore' } })}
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
          caption={[cigar.vitola, cigar.country, cigar.strength].join(' · ')}
          onAddPhotos={async () => {
            const uris = await pickPhotos();
            if (uris.length) setCatalogPhotos(cigar.id, [...catalogPhotos, ...uris]);
          }}
          onRemovePhoto={(key) => setCatalogPhotos(cigar.id, catalogPhotos.filter((u) => u !== key))}
          topRight={<WalletPill variant={winW < 380 ? 'compact' : undefined} size={44} />}
          side={
            <>
              <GlassIcon icon="share-outline" label="Partager" onPress={share} />
              <GlassIcon
                icon={isWish ? 'bookmark' : 'bookmark-outline'}
                label={isWish ? 'Retirer de la liste d’envies' : 'Ajouter à la liste d’envies'}
                selected={isWish}
                onPress={() => toggleList('wishlist', cigar.id)}
              />
            </>
          }
        />

        {/* The essentials, said once: price, rating, size & time. */}
        <View style={styles.lead}>
          <View style={styles.priceLine}>
            <Text style={styles.priceValue}>{money(cigar.priceSingle, priceCurrency)}</Text>
            <Text style={styles.muted}>/ unité</Text>
          </View>
          <View style={styles.metaRow}>
            <Stars value={cigar.rating} size={14} />
            <Text style={styles.ratingNum}>{cigar.rating.toFixed(1).replace('.', ',')}</Text>
            <Text style={styles.muted}>· {compact(cigar.ratingCount)}</Text>
          </View>
          <Text style={styles.muted}>
            {lengthMm} mm × {cigar.ringGauge} · {minutesLabel(minutes)}
          </Text>
        </View>

        {shareNote && (
          <View style={{ marginTop: spacing.md }}>
            <Banner icon="checkmark-circle" tone="success" text={shareNote} />
          </View>
        )}

        {owned.count > 0 && owned.first && (
          <Pressable
            accessibilityRole="link"
            style={{ marginTop: spacing.xl }}
            onPress={() => {
              tap();
              router.push({ pathname: '/item/[id]', params: { id: owned.first!.id } });
            }}>
            <Banner icon="archive" tone="success" text={`${owned.count} dans votre cave — voir`} />
          </Pressable>
        )}

        {/* My tastings: only once there is something to show (« Noter » lives in the bar). */}
        {myLogs.length > 0 && myStats && (
          <>
            <SectionHeader title="Mes dégustations" />
            <Card style={{ gap: spacing.md }}>
              <View style={styles.statsRow}>
                <Stat label="Ma note" value={`${myStats.avg.toFixed(1).replace('.', ',')}/5`} />
                <Stat label="Séances" value={String(myLogs.length)} />
                {myStats.dur ? <Stat label="Durée moy." value={`${myStats.dur} min`} /> : null}
              </View>
              {myStats.note && (
                <T variant="small" style={styles.note} numberOfLines={3}>« {myStats.note} »</T>
              )}
              {myLogs.slice(0, 3).map((l) => (
                <Pressable
                  key={l.id}
                  accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/log/[id]', params: { id: l.id } })}
                  style={({ pressed }) => [styles.logLine, pressed && { opacity: 0.7 }]}>
                  <Stars value={l.overall} size={13} />
                  <T variant="small" style={{ flex: 1, minWidth: 0 }} numberOfLines={2}>
                    {relativeDays(l.smokedAt)}
                    {l.location?.label ? ` · ${l.location.label}` : ''}
                  </T>
                  <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
                </Pressable>
              ))}
            </Card>
          </>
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
            <T variant="body" style={{ color: colors.textMuted, marginTop: spacing.xxl }}>{cigar.description}</T>

            <SectionHeader title="Spécifications" />
            <Card style={{ paddingVertical: spacing.xs }}>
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
                </View>
                <StrengthMeter strength={cigar.strength} />
              </View>
              <Row icon="earth-outline" label="Origine" value={cigar.country} onPress={() => browse({ country: cigar.country })} />
              <Row icon="shapes-outline" label="Forme" value={facts.spec.shape} onPress={() => browse({ vitola: cigar.vitola })} />
              <Row icon="hand-left-outline" label="Type de roulage" value={facts.spec.rolling} />
              <Row icon="square-outline" label="Section" value={facts.spec.section} />
              <Row icon="ellipse-outline" label="Diamètre" value={`${ringMm} mm`} />
              <Row icon="resize-outline" label="Longueur" value={`${cigar.lengthIn}"`} />
              <Row icon="leaf" label="Cape" value={cigar.wrapper} />
              <Row icon="layers-outline" label="Sous-cape" value={cigar.binder} />
              <Row
                icon="albums-outline"
                label="Tripe"
                value={cigar.filler}
                last={!(cigar.priceBox != null && cigar.boxCount != null) && owned.paid == null}
              />
              {cigar.priceBox != null && cigar.boxCount != null && (
                <Row icon="cube-outline" label={`Boîte de ${cigar.boxCount}`} value={money(cigar.priceBox, priceCurrency)} last={owned.paid == null} />
              )}
              {owned.paid != null && <Row icon="wallet-outline" label="Prix payé" value={money(owned.paid, currency)} last />}
            </Card>
            {priceHint && <T variant="small" style={{ marginTop: spacing.sm }}>{priceHint}</T>}

            <SectionHeader title="Notes des utilisateurs" />
            <View style={{ gap: 6 }}>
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

            <SectionHeader title="Adjectifs les plus cités" />
            <View style={styles.wrap}>
              {facts.adj.map((a) => (
                <View key={a.word} style={styles.adj}>
                  <Text style={styles.adjText}>{a.word}</Text>
                </View>
              ))}
            </View>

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

            {facts.history && (
              <>
                <SectionHeader title={cigar.brand} />
                <T variant="body" style={{ color: colors.textMuted }}>{facts.history}</T>
                <Pressable accessibilityRole="link" onPress={() => browse({ q: cigar.brand })} style={styles.brandLink}>
                  <Text style={styles.moreText}>Tous les cigares {cigar.brand}</Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.gold} />
                </Pressable>
              </>
            )}
          </>
        )}

        {similar.length > 0 && (
          <>
            <SectionHeader title="Cigares similaires" action="Tout voir" onAction={() => browse({ strength: strengthGroup(cigar.strength), sort: 'rating' })} />
            <Rail>
              {similar.map((c) => (
                <CatalogCard key={c.id} cigar={c} currency={currency} replace />
              ))}
            </Rail>
          </>
        )}
      </Screen>

      <ConsumeHost />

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
            label={winW < 340 ? 'Ajouter' : owned.first ? 'Ajouter encore' : 'Ajouter à ma cave'}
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
    <View style={{ flex: 1, minWidth: 80, gap: 2 }}>
      <T variant="small" style={{ fontSize: 11 }}>{label}</T>
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/** Round glass icon for the hero's side column (same look as the hero's « + photos »). */
function GlassIcon({ icon, label, onPress, selected }: { icon: IconName; label: string; onPress: () => void; selected?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected != null ? { selected } : undefined}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
      <Glass radius={22} />
      <Ionicons name={icon} size={20} color={selected ? colors.gold : colors.text} style={{ position: 'relative', zIndex: 1 }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lead: { gap: spacing.sm, marginTop: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  ratingNum: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  priceValue: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.gold },
  round: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  note: { color: colors.text, fontFamily: fonts.italic },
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  statValue: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.gold },
  logLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 6 },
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
  moreText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.gold },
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
  brandLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
});
