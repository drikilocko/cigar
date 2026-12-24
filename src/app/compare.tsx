import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { StrengthMeter, backOr, compact, openCigar, useGutter } from '@/components/discover';
import { useCompare } from '@/components/discover/compare';
import { Button, CigarArt, Screen, Stars, T, TopBar, tap } from '@/components/ui';
import { catalogById } from '@/data/catalog';
import { cigarImage } from '@/data/cigar-images';
import { money, sizeLabel } from '@/lib/format';
import { DESKTOP_GUTTER, useIsDesktop, useSidebarWidth } from '@/lib/layout';
import { stockOf, useStore } from '@/store';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { CatalogCigar } from '@/types';
import { STRENGTHS } from '@/types';

const GAP = 10;
const MIN_COL = 138;
const MAX_COL = 300;

/** /compare?ids=a,b,c — 2 or 3 catalogue cigars side by side (horizontal scroll on narrow phones). */
export default function CompareScreen() {
  const { ids: raw } = useLocalSearchParams<{ ids?: string }>();
  const currency = useStore((s) => s.settings.currency);
  const items = useStore((s) => s.items);
  const { width } = useWindowDimensions();
  const desktop = useIsDesktop();
  const sidebar = useSidebarWidth();
  const gutter = useGutter();

  const cigars = useMemo(
    () =>
      Array.from(new Set((raw ?? '').split(',').filter(Boolean)))
        .map((id) => catalogById(id))
        .filter((c): c is CatalogCigar => !!c)
        .slice(0, 3),
    [raw],
  );
  const owned = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => i.catalogId && m.set(i.catalogId, (m.get(i.catalogId) ?? 0) + stockOf(i)));
    return m;
  }, [items]);

  const n = cigars.length;
  // Screen content is capped at 720 px on phones/tablets and full width (minus sidebar) on desktop.
  const avail = (desktop ? width - sidebar : Math.min(width, 720)) - 2 * (desktop ? DESKTOP_GUTTER : gutter);
  const colW = n ? Math.min(MAX_COL, Math.max(MIN_COL, Math.floor((avail - GAP * (n - 1)) / n))) : MIN_COL;

  const remove = (id: string) => {
    tap();
    useCompare.getState().remove(id);
    const next = cigars.filter((c) => c.id !== id).map((c) => c.id);
    if (next.length < 2) backOr('/cigares?view=explore')();
    else router.setParams({ ids: next.join(',') });
  };

  if (n < 2) {
    return (
      <Screen header={<TopBar title="Comparer" onBack={backOr('/cigares?view=explore')} />}>
        <View style={styles.empty}>
          <Ionicons name="git-compare-outline" size={30} color={colors.gold} />
          <T variant="h3" style={{ textAlign: 'center' }}>Choisissez 2 ou 3 cigares</T>
          <T variant="small" style={{ textAlign: 'center' }}>Appuyez longuement sur une carte.</T>
          <Button label="Explorer le catalogue" icon="compass-outline" onPress={() => router.navigate({ pathname: '/cigares', params: { view: 'explore' } })} />
        </View>
      </Screen>
    );
  }

  const prices = cigars.map((c) => c.priceSingle);
  const cheapest = prices.every((p, _, a) => p === a[0]) ? null : cigars[prices.indexOf(Math.min(...prices))].id;
  const ratings = cigars.map((c) => c.rating);
  const best = ratings.every((r, _, a) => r === a[0]) ? null : cigars[ratings.indexOf(Math.max(...ratings))].id;
  const shared = new Set<string>(cigars[0].flavors.filter((f) => cigars.every((c) => (c.flavors as string[]).includes(f))));

  const cells = (render: (c: CatalogCigar) => ReactNode) => (
    <View style={styles.row}>
      {cigars.map((c) => (
        <View key={c.id} style={[styles.cell, { width: colW }]}>
          {render(c)}
        </View>
      ))}
    </View>
  );
  const section = (label: string, render: (c: CatalogCigar) => ReactNode) => (
    <View style={styles.section}>
      <Text style={styles.label}>{label}</Text>
      {cells(render)}
    </View>
  );

  return (
    <Screen header={<TopBar title="Comparer" onBack={backOr('/cigares?view=explore')} />}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -gutter }}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: spacing.sm }}>
        <View>
          {cells((c) => (
            <Head cigar={c} width={colW} onOpen={() => openCigar(c.id)} onRemove={() => remove(c.id)} />
          ))}

          {section('Prix indicatif', (c) => (
            <>
              <Text style={[styles.big, c.id === cheapest && styles.win]}>{money(c.priceSingle, c.currency ?? currency)}</Text>
              {c.id === cheapest && <Text style={styles.badge}>Le moins cher</Text>}
            </>
          ))}
          {section('Note', (c) => (
            <>
              <View style={styles.inline}>
                <Text style={[styles.big, c.id === best && styles.win]}>{c.rating.toFixed(1).replace('.', ',')}</Text>
                <Stars value={c.rating} size={11} />
              </View>
              <T variant="small">{compact(c.ratingCount)}</T>
              {c.id === best && <Text style={styles.badge}>Mieux noté</Text>}
            </>
          ))}
          {section('Force', (c) => (
            <>
              <StrengthMeter strength={c.strength} compact />
              <Text style={styles.value}>
                {c.strength} · {STRENGTHS.indexOf(c.strength) + 1}/5
              </Text>
            </>
          ))}
          {section('Vitola', (c) => <Text style={styles.value}>{c.vitola}</Text>)}
          {section('Taille', (c) => <Text style={styles.value}>{sizeLabel(c.lengthIn, c.ringGauge)}</Text>)}
          {section('Cape', (c) => (
            <View style={[styles.inline, { alignItems: 'flex-start' }]}>
              <View style={[styles.dot, { marginTop: 4, backgroundColor: wrapperColors[c.wrapperShade] ?? colors.surfaceHigh }]} />
              <Text style={[styles.value, { flexShrink: 1 }]}>
                {c.wrapper} · {c.wrapperShade}
              </Text>
            </View>
          ))}
          {section('Origine', (c) => <Text style={styles.value}>{c.country}</Text>)}
          {section('Saveurs', (c) => (
            <View style={styles.flavors}>
              {c.flavors.map((f) => (
                <Text key={f} style={[styles.flavor, shared.has(f) && styles.flavorShared]}>
                  {f}
                </Text>
              ))}
            </View>
          ))}
          {section('Dans ma cave', (c) => {
            const q = owned.get(c.id) ?? 0;
            return <Text style={[styles.value, !q && { color: colors.textFaint }]}>{q ? `${q} en stock` : 'Aucun'}</Text>;
          })}
          <View style={{ height: spacing.md }} />
          {cells((c) => (
            <Button
              label="Ajouter"
              icon="add"
              size="sm"
              variant="secondary"
              onPress={() => router.push({ pathname: '/item/new', params: { catalogId: c.id } })}
            />
          ))}
        </View>
      </ScrollView>
      {shared.size > 0 && (
        <T variant="small" style={{ marginTop: spacing.lg }}>
          En doré : les saveurs communes aux {n} cigares.
        </T>
      )}
    </Screen>
  );
}

function Head({ cigar, width, onOpen, onRemove }: { cigar: CatalogCigar; width: number; onOpen: () => void; onRemove: () => void }) {
  const img = cigarImage(cigar.id)?.src;
  const h = Math.round(width * 1.05);
  const tint = wrapperColors[cigar.wrapperShade] ?? colors.surfaceHigh;
  const name = `${cigar.brand} ${cigar.line}`;
  return (
    <View style={{ gap: spacing.sm }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Ouvrir ${name}`}
        onPress={() => {
          tap();
          onOpen();
        }}
        style={({ pressed }) => [styles.img, { height: h }, pressed && { opacity: 0.9 }]}>
        {img ? (
          <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <LinearGradient colors={[tint + '26', colors.surface]} style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={{ transform: [{ rotate: '-28deg' }] }}>
              <CigarArt shade={cigar.wrapperShade} width={Math.round(width * 0.8)} />
            </View>
          </LinearGradient>
        )}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Retirer ${name} de la comparaison`} hitSlop={8} onPress={onRemove} style={styles.remove}>
        <Ionicons name="close" size={16} color={colors.text} />
      </Pressable>
      <View>
        <Text style={styles.brand} numberOfLines={2}>
          {cigar.brand}
        </Text>
        <T variant="small" numberOfLines={2}>
          {cigar.line}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', gap: GAP },
  cell: { gap: 4 },
  section: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  label: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.textMuted },
  img: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,240,220,0.06)',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  remove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14,12,10,0.6)',
  },
  brand: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.text },
  big: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  win: { color: colors.gold },
  badge: { alignSelf: 'flex-start', fontFamily: fonts.semibold, fontSize: 11, color: colors.gold },
  value: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderCurve: 'continuous' },
  flavors: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  flavor: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surfaceHigh,
  },
  flavorShared: { color: colors.gold, backgroundColor: colors.goldSoft },
});
