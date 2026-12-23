import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { Icon, type IconGlyph } from '@/components/icons';
import { StockBadge } from '@/components/stock-badge';
import { CigarThumb, Screen, Stars, T, tap } from '@/components/ui';
import { useStockAlerts } from '@/lib/alerts';
import { greeting, money, relativeDays } from '@/lib/format';
import { useIsDesktop } from '@/lib/layout';
import { daysResting, isInRange, latestReading, stockOf, useStore, valueOf } from '@/store';
import { colors, fonts, gradients, radius, spacing } from '@/theme';
import type { Humidor, HumidorReading } from '@/types';

const DATE_FMT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** Small phones (iPhone SE 1st gen, Galaxy mini…): tighter tiles and type so nothing truncates. */
const COMPACT_MAX = 360;
const useCompact = () => useWindowDimensions().width < COMPACT_MAX;

/**
 * Home — the lazy user's launchpad.
 * 1. Greeting + the number that matters (cigars in the cave).
 * 2. One hero action (AI scan) + three one-tap tiles. No truncated labels.
 * 3. Live humidor climate, cave value, ready-to-smoke rail, last tasting, tools.
 */
export default function Home() {
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);
  const humidors = useStore((s) => s.humidors);
  const readings = useStore((s) => s.readings);
  const settings = useStore((s) => s.settings);
  const favCount = useStore((s) => s.lists.favorites.length);
  const wishCount = useStore((s) => s.lists.wishlist.length);
  const { triggered } = useStockAlerts();
  // Short, never cut mid-name: up to 3 distinct brands, then "+N".
  const alertBrands = useMemo(() => {
    const brands = [...new Set(triggered.map((a) => a.item.brand))];
    const more = brands.length - 3;
    return brands.slice(0, 3).join(' · ') + (more > 0 ? ` · +${more}` : '');
  }, [triggered]);
  const desktop = useIsDesktop();
  const compact = useCompact();

  const stats = useMemo(() => {
    const inStock = items.filter((i) => stockOf(i) > 0);
    return {
      count: inStock.reduce((n, i) => n + stockOf(i), 0),
      refs: inStock.length,
      value: items.reduce((n, i) => n + valueOf(i), 0),
      ready: inStock.filter((i) => daysResting(i) >= 30).sort((a, b) => daysResting(b) - daysResting(a)),
    };
  }, [items]);

  const lastLog = logs[0];
  const today = DATE_FMT.format(new Date());

  const actions = (
    <View style={{ gap: spacing.md }}>
      <ScanHero />
      <View style={[styles.tiles, compact && { gap: 6 }]}>
        <Tile icon="flame" label="Noter" hint="Dégustation" onPress={() => router.push('/log/new')} />
        <Tile icon="add" label="Ajouter" hint="À ma cave" onPress={() => router.push('/item/new')} />
        <Tile icon="moon" label="Ce soir" hint="Que fumer ?" onPress={() => router.push('/tonight')} />
      </View>
      <FavShortcut favorites={favCount} wishlist={wishCount} />
    </View>
  );

  const side = (
    <View style={{ gap: spacing.md }}>
      <ValueCard value={money(stats.value, settings.currency)} count={stats.count} refs={stats.refs} humidors={humidors.length} />
      {humidors.length > 0 ? (
        <ClimateCard humidors={humidors} readings={readings} />
      ) : (
        <LinkRow icon="humidor" title="Ajouter un humidor" body="Suivez humidité et température, recevez les alertes." onPress={() => router.push('/humidor/new')} />
      )}
    </View>
  );

  return (
    <Screen tabs>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.date, compact && { letterSpacing: 1 }]}>{today}</Text>
          <Text style={styles.hello}>
            {greeting()}
            {settings.userName ? `, ${settings.userName}` : ''}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={triggered.length ? `Alertes de stock : ${triggered.length}` : 'Alertes de stock'}
            onPress={() => {
              tap();
              router.push('/alerts');
            }}
            style={({ pressed }) => [styles.avatar, compact && styles.avatarCompact, pressed && styles.pressed]}>
            <Icon name="bell" size={20} color={triggered.length ? colors.ember : colors.text} fillOpacity={triggered.length ? 0.3 : 0} />
            {triggered.length > 0 && (
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>{triggered.length > 9 ? '9+' : triggered.length}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réglages"
            onPress={() => {
              tap();
              router.push('/settings');
            }}
            style={({ pressed }) => [styles.avatar, compact && styles.avatarCompact, pressed && styles.pressed]}>
            {settings.userName ? (
              <Text style={styles.avatarText}>{settings.userName.slice(0, 1).toUpperCase()}</Text>
            ) : (
              <Icon name="sliders" size={20} color={colors.text} />
            )}
          </Pressable>
        </View>
      </View>
      <Text style={[styles.headline, compact && styles.headlineCompact]}>
        {stats.count > 0 ? (
          <>
            <Text style={styles.headlineNum}>{stats.count}</Text> cigares vous attendent
          </>
        ) : (
          'Votre cave commence ici'
        )}
      </Text>

      {triggered.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${triggered.length} cigare${triggered.length > 1 ? 's' : ''} à racheter`}
          onPress={() => {
            tap();
            router.push('/alerts');
          }}
          style={({ pressed }) => [styles.alert, pressed && styles.pressed]}>
          <View style={styles.alertIcon}>
            <Icon name="bell" size={20} color={colors.ember} fillOpacity={0.35} strokeWidth={2} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={styles.alertTitle}>
              {triggered.length} cigare{triggered.length > 1 ? 's' : ''} à racheter
            </Text>
            <Text style={styles.alertBody} numberOfLines={2}>
              {alertBrands}
            </Text>
          </View>
          <Icon name="chevron" size={18} color={colors.ember} />
        </Pressable>
      )}

      {desktop ? (
        <View style={styles.desktopRow}>
          <View style={{ flex: 1.35 }}>{actions}</View>
          <View style={{ flex: 1 }}>{side}</View>
        </View>
      ) : (
        <>
          {actions}
          <View style={{ height: spacing.md }} />
          {side}
        </>
      )}

      {/* Ready to smoke */}
      {stats.ready.length > 0 && (
        <>
          <SectionTitle title="Prêts à déguster" action="Voir la cave" onAction={() => router.push('/cellar')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.md, paddingHorizontal: desktop ? 0 : spacing.xl }}
            style={{ marginHorizontal: desktop ? 0 : -spacing.xl }}>
            {stats.ready.slice(0, 10).map((i) => (
              <Pressable
                key={i.id}
                accessibilityRole="button"
                accessibilityLabel={`${i.brand} ${i.line}`}
                onPress={() => {
                  tap();
                  router.push({ pathname: '/item/[id]', params: { id: i.id } });
                }}
                style={({ pressed }) => [styles.ready, pressed && styles.pressed]}>
                <View>
                  <CigarThumb shade={i.wrapperShade} photoUri={i.photoUri} height={96} style={{ borderRadius: 0 }} />
                  <StockBadge item={i} compact />
                </View>
                <View style={styles.readyBody}>
                  <Text style={styles.readyBrand} numberOfLines={1}>{i.brand}</Text>
                  <Text style={styles.readyLine} numberOfLines={2}>{i.line}</Text>
                  <View style={styles.readyMeta}>
                    <Icon name="clock" size={13} color={colors.gold} strokeWidth={2} />
                    <Text style={styles.readyMetaText}>{daysResting(i)} j de repos</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {/* Last tasting */}
      <SectionTitle title="Dernière dégustation" action={logs.length > 1 ? 'Tout le journal' : undefined} onAction={() => router.push('/journal')} />
      {lastLog ? (
        <LinkRow
          icon="flame"
          title={lastLog.cigarName}
          onPress={() => router.push({ pathname: '/log/[id]', params: { id: lastLog.id } })}
          footer={
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 }}>
              <Stars value={lastLog.overall} size={13} />
              <T variant="small" style={{ flexShrink: 1 }}>
                {relativeDays(lastLog.smokedAt)}
                {lastLog.location?.label ? ` · ${lastLog.location.label}` : ''}
              </T>
            </View>
          }
        />
      ) : (
        <LinkRow icon="flame" title="Notez votre premier cigare" body="30 secondes : note, saveurs, lieu." onPress={() => router.push('/log/new')} />
      )}

      <SectionTitle title="Pour aller plus loin" />
      <LinkRow icon="cutter" title="Outils du cigare" body="Cigare 101, formes, capes, jauge de diamètre, top notés" onPress={() => router.push('/tools')} />
    </Screen>
  );
}

/* ------------------------------------------------------------------ hero */

function ScanHero() {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scanner un cigare"
      onPress={() => {
        tap();
        router.push('/scan');
      }}
      style={({ pressed }) => [styles.hero, compact && { padding: spacing.lg, minHeight: 184 }, pressed && styles.pressed]}>
      <LinearGradient colors={gradients.brass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* Decorative cigar band, embossed into the brass */}
      <Svg width={190} height={190} viewBox="0 0 190 190" style={styles.heroArt} pointerEvents="none">
        <Circle cx={95} cy={95} r={78} stroke="#1C1309" strokeOpacity={0.12} strokeWidth={1.5} fill="none" />
        <Circle cx={95} cy={95} r={62} stroke="#1C1309" strokeOpacity={0.16} strokeWidth={10} fill="none" />
        <Ellipse cx={95} cy={95} rx={34} ry={24} stroke="#1C1309" strokeOpacity={0.2} strokeWidth={1.5} fill="#FFF6E0" fillOpacity={0.18} />
        <Path d="M78 95h34M95 84v22" stroke="#1C1309" strokeOpacity={0.22} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
      <View style={[styles.heroBadge, compact && { left: spacing.lg }]}>
        <Icon name="sparkle" size={13} color={colors.onGold} fillOpacity={0.5} strokeWidth={2} />
        <Text style={styles.heroBadgeText}>IA</Text>
      </View>
      <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]}>Scanner{'\n'}un cigare</Text>
      <Text style={styles.heroBody}>Photographiez la bague, l’IA remplit la fiche.</Text>
      <View style={styles.heroCta}>
        <Icon name="scan" size={18} color={colors.gold} active />
        <Text style={styles.heroCtaText}>Ouvrir l’appareil</Text>
        <Icon name="arrow" size={16} color={colors.gold} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

function Tile({ icon, label, hint, onPress }: { icon: IconGlyph; label: string; hint: string; onPress: () => void }) {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} — ${hint}`}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, compact && styles.tileCompact, pressed && styles.pressed]}>
      <View style={[styles.tileIcon, compact && { width: 40, height: 40, borderRadius: 13 }]}>
        <Icon name={icon} size={compact ? 22 : 24} color={colors.gold} />
      </View>
      <View style={{ minWidth: 0 }}>
        <Text style={[styles.tileLabel, compact && { fontSize: 14 }]} numberOfLines={1}>{label}</Text>
        <Text style={[styles.tileHint, compact && { fontSize: 11.5 }]} numberOfLines={2}>{hint}</Text>
      </View>
    </Pressable>
  );
}

/** One-tap shortcut to the Favoris / Envies lists (heart = like). */
function FavShortcut({ favorites, wishlist }: { favorites: number; wishlist: number }) {
  const sub =
    favorites + wishlist === 0
      ? 'Touchez ♥ sur un cigare pour l’ajouter'
      : `${favorites} favori${favorites > 1 ? 's' : ''} · ${wishlist} envie${wishlist > 1 ? 's' : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mes favoris : ${sub}`}
      onPress={() => {
        tap();
        router.push('/favorites');
      }}
      style={({ pressed }) => [styles.fav, pressed && styles.pressed]}>
      <View style={styles.favIcon}>
        <Icon name="heart" size={20} color={colors.ember} fillOpacity={0.45} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.favTitle} numberOfLines={1}>Mes favoris</Text>
        <Text style={styles.favBody} numberOfLines={1}>{sub}</Text>
      </View>
      {favorites > 0 && (
        <View style={styles.favCount}>
          <Text style={styles.favCountText}>{favorites}</Text>
        </View>
      )}
      <Icon name="chevron" size={18} color={colors.textFaint} />
    </Pressable>
  );
}

/* ------------------------------------------------------------------ cards */

function ValueCard({ value, count, refs, humidors }: { value: string; count: number; refs: number; humidors: number }) {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ma cave : ${value}`}
      onPress={() => {
        tap();
        router.push('/cellar');
      }}
      style={({ pressed }) => [styles.value, pressed && styles.pressed]}>
      <LinearGradient colors={gradients.card} style={StyleSheet.absoluteFill} />
      <View style={styles.valueGlow} pointerEvents="none" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[styles.caption, { flexShrink: 1 }]} numberOfLines={1}>Valeur de la cave</Text>
        <Icon name="chevron" size={18} color={colors.textFaint} />
      </View>
      <Text style={[styles.valueNum, compact && { fontSize: 33, lineHeight: 40 }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <View style={styles.valueStats}>
        <Stat n={count} label="cigares" />
        <View style={styles.dot} />
        <Stat n={refs} label="références" />
        <View style={styles.dot} />
        <Stat n={humidors} label={humidors > 1 ? 'humidors' : 'humidor'} />
      </View>
    </Pressable>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <Text style={styles.statText}>
      <Text style={styles.statNum}>{n}</Text> {label}
    </Text>
  );
}

function ClimateCard({ humidors, readings }: { humidors: Humidor[]; readings: HumidorReading[] }) {
  const compact = useCompact();
  return (
    <View style={[styles.climate, compact && { padding: spacing.md + 2 }]}>
      <Text style={[styles.caption, { marginBottom: spacing.sm }]}>Climat des humidors</Text>
      {humidors.slice(0, 3).map((h, idx) => {
        const r = latestReading(readings, h.id);
        const ok = r ? isInRange(h, r) : true;
        const tone = !r ? colors.textFaint : ok ? colors.success : colors.ember;
        const status = !r
          ? 'Aucun relevé'
          : ok
            ? 'Idéal'
            : r.humidity > h.targetHumidityMax
              ? 'Trop humide'
              : r.humidity < h.targetHumidityMin
                ? 'Trop sec'
                : 'Température';
        return (
          <Pressable
            key={h.id}
            accessibilityRole="button"
            accessibilityLabel={`${h.name} : ${status}`}
            onPress={() => {
              tap();
              router.push({ pathname: '/humidor/[id]', params: { id: h.id } });
            }}
            style={({ pressed }) => [styles.climateRow, idx > 0 && styles.climateSep, pressed && { opacity: 0.7 }]}>
            <Gauge pct={r?.humidity ?? 0} color={tone} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <View style={styles.climateTop}>
                <Text style={[styles.climateName, compact && { fontSize: 14 }]} numberOfLines={2}>{h.name}</Text>
                <View style={[styles.statusPill, { backgroundColor: !r ? colors.surfaceHigh : ok ? colors.successSoft : colors.emberSoft }]}>
                  <Text style={[styles.statusText, { color: tone }]} numberOfLines={1}>{status}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="thermo" size={13} color={colors.textMuted} strokeWidth={1.8} />
                <T variant="small" numberOfLines={1} style={{ flexShrink: 1, minWidth: 0 }}>
                  {r ? `${r.temperature} °C · cible ${h.targetHumidityMin}–${h.targetHumidityMax} %` : 'Ajoutez un relevé'}
                </T>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Humidity ring gauge (0–100 %), value in the middle. */
function Gauge({ pct, color }: { pct: number; color: string }) {
  const R = 19;
  const C = 2 * Math.PI * R;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <View style={styles.gauge}>
      <Svg width={48} height={48} viewBox="0 0 48 48">
        <Circle cx={24} cy={24} r={R} stroke={colors.border} strokeWidth={4} fill="none" />
        <Circle
          cx={24}
          cy={24}
          r={R}
          stroke={color}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(C * p) / 100} ${C}`}
          transform="rotate(-90 24 24)"
        />
      </Svg>
      <Text style={styles.gaugeText}>
        {pct ? `${Math.round(pct)}` : '–'}
        <Text style={styles.gaugeUnit}>%</Text>
      </Text>
    </View>
  );
}

function LinkRow({ icon, title, body, footer, onPress }: { icon: IconGlyph; title: string; body?: string; footer?: ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <View style={styles.linkIcon}>
        <Icon name={icon} size={22} color={colors.gold} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={styles.linkTitle} numberOfLines={2}>{title}</Text>
        {body ? <T variant="small" numberOfLines={3}>{body}</T> : null}
        {footer}
      </View>
      <Icon name="chevron" size={18} color={colors.textFaint} />
    </Pressable>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={{ flexShrink: 0 }}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ styles */

const card = {
  backgroundColor: colors.surface,
  borderRadius: radius.lg,
  borderCurve: 'continuous' as const,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.border,
  borderTopColor: 'rgba(255,240,220,0.09)',
};

const styles = StyleSheet.create({
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },

  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginTop: spacing.lg },
  date: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.textFaint, marginBottom: 6 },
  hello: { fontFamily: fonts.displayItalic, fontSize: 20, lineHeight: 24, color: colors.gold },
  headline: { fontFamily: fonts.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.7, color: colors.text, marginTop: 4, marginBottom: spacing.xl },
  headlineCompact: { fontSize: 26, lineHeight: 31, letterSpacing: -0.5 },
  headlineNum: { color: colors.gold },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    marginTop: 4,
  },
  headerActions: { flexDirection: 'row', gap: spacing.sm, flexShrink: 0 },
  avatarCompact: { width: 42, height: 42, borderRadius: 21 },
  bubble: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ember,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  bubbleText: { fontFamily: fonts.black, fontSize: 10, lineHeight: 12, color: '#fff' },

  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.emberSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(233,120,74,0.35)',
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(233,120,74,0.16)',
  },
  alertTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.text },
  alertBody: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.textMuted },

  fav: { ...card, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.md },
  favIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(233,120,74,0.13)',
  },
  favTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.text },
  favBody: { fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17, color: colors.textMuted },
  favCount: { flexShrink: 0, minWidth: 26, height: 22, paddingHorizontal: 7, borderRadius: 11, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  favCountText: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold },
  avatarText: { fontFamily: fonts.display, fontSize: 19, color: colors.gold },

  desktopRow: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start' },

  hero: {
    minHeight: 196,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: spacing.xl,
    justifyContent: 'flex-end',
  },
  heroArt: { position: 'absolute', right: -42, top: -38 },
  heroBadge: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: 'rgba(28,19,9,0.12)',
  },
  heroBadgeText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 1.2, color: colors.onGold },
  heroTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: -0.8, color: colors.onGold, marginTop: 36 },
  heroTitleCompact: { fontSize: 27, lineHeight: 29 },
  heroBody: { fontFamily: fonts.medium, fontSize: 14, color: 'rgba(28,19,9,0.72)', marginTop: 6 },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    marginTop: spacing.lg,
    paddingLeft: 12,
    paddingRight: 14,
    height: 40,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.onGold,
  },
  heroCtaText: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },

  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { ...card, flex: 1, minWidth: 0, padding: spacing.md, gap: spacing.md, minHeight: 112, justifyContent: 'space-between' },
  tileCompact: { padding: 10, gap: spacing.sm, minHeight: 104 },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  tileLabel: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: -0.2, color: colors.text },
  tileHint: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },

  caption: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.textFaint },

  value: { ...card, overflow: 'hidden', padding: spacing.lg, gap: spacing.xs },
  valueGlow: {
    position: 'absolute',
    right: -60,
    top: -80,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.gold,
    opacity: 0.07,
  },
  valueNum: { fontFamily: fonts.display, fontSize: 38, lineHeight: 44, letterSpacing: -1, color: colors.text },
  valueStats: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  statText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  statNum: { fontFamily: fonts.bold, color: colors.gold },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.textFaint },

  climate: { ...card, padding: spacing.lg },
  climateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  climateSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  climateTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  climateName: { flex: 1, minWidth: 0, fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: colors.text },
  statusPill: { flexShrink: 0, paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, borderCurve: 'continuous' },
  statusText: { fontFamily: fonts.bold, fontSize: 11.5 },
  gauge: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  gaugeText: { position: 'absolute', fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  gaugeUnit: { fontSize: 9, color: colors.textMuted },

  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.xxl, marginBottom: spacing.md },
  sectionTitle: { flexShrink: 1, minWidth: 0, fontFamily: fonts.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.4, color: colors.text },
  sectionAction: { fontFamily: fonts.bold, fontSize: 13, color: colors.gold },

  ready: { ...card, width: 168, overflow: 'hidden' },
  readyBody: { flex: 1, padding: spacing.md, gap: 2 },
  readyBrand: { fontFamily: fonts.display, fontSize: 17, letterSpacing: -0.3, color: colors.text },
  readyLine: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  readyMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 'auto', paddingTop: 8 },
  readyMetaText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.gold },

  link: { ...card, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  linkIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  linkTitle: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: -0.1, color: colors.text },
});
