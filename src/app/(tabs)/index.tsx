import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Icon, type IconGlyph } from '@/components/icons';
import { CigarRowCard, ConsumeSheet, buildRows, useStockActions } from '@/components/cellar/cigar-list';
import { Rail, useCardWidth } from '@/components/discover';
import { Glass, Screen, Stars, T, tap } from '@/components/ui';
import { Avatar } from '@/components/avatar';
import { MoreToggle } from '@/components/more-toggle';
import { useStockAlerts } from '@/lib/alerts';
import { money, relativeDays } from '@/lib/format';
import { useIsDesktop } from '@/lib/layout';
import { daysResting, isInRange, latestReading, stockOf, useStore, valueOf } from '@/store';
import { colors, fonts, gradients, radius, spacing } from '@/theme';
import type { CollectionItem, Humidor, HumidorReading } from '@/types';


/** Small phones (iPhone SE 1st gen, Galaxy mini…): tighter tiles and type so nothing truncates. */
const COMPACT_MAX = 360;
const useCompact = () => useWindowDimensions().width < COMPACT_MAX;

/**
 * Home — a calm, visual landing for the lazy user.
 * Profile + favorites + alerts in the header, one big scan hero, three one-tap tiles,
 * humidor climate, then the two cigar rails. Everything else waits behind "Voir plus".
 * The cave value / cigar count live in the wallet dock (phone) and the sidebar (desktop):
 * never repeated here.
 */
export default function Home() {
  const items = useStore((s) => s.items);
  const logs = useStore((s) => s.logs);
  const humidors = useStore((s) => s.humidors);
  const readings = useStore((s) => s.readings);
  const settings = useStore((s) => s.settings);
  const { triggered } = useStockAlerts();
  const desktop = useIsDesktop();
  const compact = useCompact();
  const [more, setMore] = useState(false);

  const { value, count } = useMemo(
    () => ({ value: items.reduce((n, i) => n + valueOf(i), 0), count: items.reduce((n, i) => n + stockOf(i), 0) }),
    [items],
  );
  const readyItems = useMemo(
    () => items.filter((i) => stockOf(i) > 0 && daysResting(i) >= 30).sort((a, b) => daysResting(b) - daysResting(a)),
    [items],
  );

  const cardW = useCardWidth();
  const { increment } = useStockActions();
  const [consume, setConsume] = useState<CollectionItem | null>(null);
  const ready = useMemo(() => buildRows(readyItems.slice(0, 10), logs), [readyItems, logs]);
  const restock = useMemo(() => buildRows(triggered.slice(0, 10).map((a) => a.item), logs), [triggered, logs]);

  const lastLog = logs[0];
  const avatar = compact ? 44 : 50;

  const actions = (
    <View style={{ gap: spacing.md }}>
      <ValueCard value={money(value, settings.currency)} count={count} />
      <View style={[styles.tiles, compact && { gap: 6 }]}>
        <Tile icon="flame" label="Noter" a11y="Noter une dégustation" onPress={() => router.push('/log/new')} />
        <Tile icon="add" label="Ajouter" a11y="Ajouter à ma cave" onPress={() => router.push('/item/new')} />
        <Tile icon="scan" label="Scanner" a11y="Scanner un cigare" onPress={() => router.push('/scan')} />
      </View>
    </View>
  );

  const side =
    humidors.length > 0 ? (
      <ClimateCard humidors={humidors} readings={readings} />
    ) : (
      <LinkRow icon="humidor" title="Ajouter un humidor" onPress={() => router.push('/humidor/new')} />
    );

  return (
    <Screen tabs>
      {/* Header: profile photo + name (→ Réglages), stock alerts. */}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profil et réglages"
          onPress={() => {
            tap();
            router.push('/settings');
          }}
          style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
          <Avatar size={avatar} />
          <Text style={[styles.name, compact && styles.nameCompact]} numberOfLines={1}>
            {settings.userName || 'Mon profil'}
          </Text>
        </Pressable>
        <HeaderButton
          label={triggered.length ? `Alertes de stock : ${triggered.length} à racheter` : 'Alertes de stock'}
          onPress={() => router.push('/alerts')}>
          <Icon name="bell" size={20} color={triggered.length ? colors.ember : colors.text} fillOpacity={triggered.length ? 0.3 : 0} />
          {triggered.length > 0 && (
            <View style={styles.bubble}>
              <Text style={styles.bubbleText}>{triggered.length > 9 ? '9+' : triggered.length}</Text>
            </View>
          )}
        </HeaderButton>
      </View>

      {desktop ? (
        <View style={styles.desktopRow}>
          <View style={{ flex: 1.35 }}>{actions}</View>
          <View style={{ flex: 1 }}>{side}</View>
        </View>
      ) : (
        <>
          {actions}
          <View style={{ height: spacing.xxl }} />
          {side}
        </>
      )}

      {/* Ready to smoke — the pleasant part first */}
      {ready.length > 0 && (
        <>
          <SectionTitle title="Prêts à déguster" />
          <Rail>
            {ready.map((r) => (
              <CigarRowCard key={r.item.id} row={r} width={cardW} currency={settings.currency} onMinus={setConsume} onPlus={increment} />
            ))}
            <SeeMoreTile cardW={cardW} label="Voir plus dans Ma cave" onPress={() => router.navigate({ pathname: '/cigares', params: { view: 'cave' } })} />
          </Rail>
        </>
      )}

      {/* To restock: triggered alerts, outlined red (sold out) / ember (low) */}
      {restock.length > 0 && (
        <>
          <SectionTitle title="À racheter" />
          <Rail>
            {restock.map((r) => (
              <CigarRowCard key={r.item.id} row={r} width={cardW} currency={settings.currency} onMinus={setConsume} onPlus={increment} />
            ))}
            <SeeMoreTile cardW={cardW} label="Voir plus dans les alertes" onPress={() => router.push('/alerts')} />
          </Rail>
        </>
      )}
      <ConsumeSheet item={consume} onClose={() => setConsume(null)} />

      {/* Secondary: last tasting + tools, on demand */}
      <View style={styles.moreWrap}>
        <MoreToggle open={more} onToggle={() => setMore((m) => !m)} label="Voir plus" />
      </View>
      {more && (
        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          {lastLog ? (
            <LinkRow
              icon="flame"
              title={lastLog.cigarName}
              onPress={() => router.push({ pathname: '/log/[id]', params: { id: lastLog.id } })}
              footer={
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 }}>
                  <Stars value={lastLog.overall} size={13} />
                  <T variant="small" style={{ flexShrink: 1 }}>{relativeDays(lastLog.smokedAt)}</T>
                </View>
              }
            />
          ) : (
            <LinkRow icon="flame" title="Notez votre premier cigare" onPress={() => router.push('/log/new')} />
          )}
          <LinkRow icon="cutter" title="Outils du cigare" onPress={() => router.push('/tools')} />
        </View>
      )}
    </Screen>
  );
}

/** End of a rail: a glass "+" circle centred on the card image area, "Voir plus" under it. */
function SeeMoreTile({ cardW, label, onPress }: { cardW: number; label: string; onPress: () => void }) {
  const desktop = useIsDesktop();
  const imgH = Math.round(cardW * 1.25);
  const size = desktop ? 72 : 66;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.seeMore,
        desktop ? { width: cardW, height: imgH } : { height: imgH },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.seeMoreCircle, { width: size, height: size, borderRadius: size / 2 }]}>
        <Glass radius={size / 2} />
        <View style={{ zIndex: 1 }}>
          <Icon name="plus" size={26} color={colors.gold} strokeWidth={2.2} />
        </View>
      </View>
      <Text style={styles.seeMoreText} numberOfLines={1}>Voir plus</Text>
    </Pressable>
  );
}

function HeaderButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.headBtn, compact && styles.headBtnCompact, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ hero */

/** The cave value, big and quiet: one number, one line. Tap → Ma cave. */
function ValueCard({ value, count }: { value: string; count: number }) {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Valeur de la cave : ${value}, ${count} cigare${count > 1 ? 's' : ''}`}
      onPress={() => {
        tap();
        router.navigate({ pathname: '/cigares', params: { view: 'cave' } });
      }}
      style={({ pressed }) => [styles.value, compact && { padding: spacing.lg, minHeight: 168 }, pressed && styles.pressed]}>
      <LinearGradient colors={gradients.card} style={StyleSheet.absoluteFill} />
      <View style={styles.valueGlow} pointerEvents="none" />
      <Text style={styles.caption} numberOfLines={1}>Valeur de la cave</Text>
      <View>
        <Text style={[styles.valueNum, compact && { fontSize: 36, lineHeight: 42 }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text style={styles.valueSub} numberOfLines={1}>
          {count} cigare{count > 1 ? 's' : ''}
        </Text>
      </View>
    </Pressable>
  );
}

function Tile({ icon, label, a11y, onPress }: { icon: IconGlyph; label: string; a11y: string; onPress: () => void }) {
  const compact = useCompact();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, compact && styles.tileCompact, pressed && styles.pressed]}>
      <View style={[styles.tileIcon, compact && { width: 42, height: 42, borderRadius: 14 }]}>
        <Icon name={icon} size={compact ? 22 : 24} color={colors.gold} />
      </View>
      <Text style={[styles.tileLabel, compact && { fontSize: 13 }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ cards */

function ClimateCard({ humidors, readings }: { humidors: Humidor[]; readings: HumidorReading[] }) {
  const compact = useCompact();
  return (
    <View style={[styles.climate, compact && { paddingHorizontal: spacing.md + 2 }]}>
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
            accessibilityLabel={`${h.name} : ${status}${r ? `, ${r.temperature} °C` : ''}`}
            onPress={() => {
              tap();
              router.push({ pathname: '/humidor/[id]', params: { id: h.id } });
            }}
            style={({ pressed }) => [styles.climateRow, idx > 0 && styles.climateSep, pressed && { opacity: 0.7 }]}>
            <Gauge pct={r?.humidity ?? 0} color={tone} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={[styles.climateName, compact && { fontSize: 14 }]} numberOfLines={2}>{h.name}</Text>
              <Text style={[styles.climateStatus, { color: tone }]} numberOfLines={1}>
                {status}
                {r ? <Text style={styles.climateTemp}>{`  ·  ${r.temperature} °C`}</Text> : null}
              </Text>
            </View>
            <Icon name="chevron" size={16} color={colors.textFaint} />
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

function LinkRow({ icon, title, footer, onPress }: { icon: IconGlyph; title: string; footer?: ReactNode; onPress: () => void }) {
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
        {footer}
      </View>
      <Icon name="chevron" size={18} color={colors.textFaint} />
    </Pressable>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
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

  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.xxl },
  profile: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginRight: spacing.xs },
  name: { flexShrink: 1, fontFamily: fonts.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.5, color: colors.text },
  nameCompact: { fontSize: 21, lineHeight: 26 },
  headBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headBtnCompact: { width: 40, height: 40, borderRadius: 20 },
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
  bubbleText: { fontFamily: fonts.black, fontSize: 9, lineHeight: 12, color: '#fff' },

  desktopRow: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },

  value: {
    ...card,
    minHeight: 184,
    overflow: 'hidden',
    padding: spacing.xl,
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  valueGlow: {
    position: 'absolute',
    right: -70,
    top: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.gold,
    opacity: 0.07,
  },
  caption: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.textFaint },
  valueNum: { fontFamily: fonts.display, fontSize: 46, lineHeight: 52, letterSpacing: -1.4, color: colors.text, fontVariant: ['tabular-nums'] },
  valueSub: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },

  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { ...card, flex: 1, minWidth: 0, paddingVertical: spacing.lg, paddingHorizontal: spacing.sm, gap: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  tileCompact: { paddingVertical: spacing.md, paddingHorizontal: 4 },
  tileIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  tileLabel: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: -0.2, color: colors.text, textAlign: 'center' },

  climate: { ...card, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  climateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  climateSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  climateName: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 20, color: colors.text },
  climateStatus: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 17 },
  climateTemp: { fontFamily: fonts.medium, color: colors.textMuted },
  gauge: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  gaugeText: { position: 'absolute', fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  gaugeUnit: { fontSize: 9, color: colors.textMuted },

  section: { marginTop: spacing.xxxl, marginBottom: spacing.lg },
  sectionTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, letterSpacing: -0.4, color: colors.text },

  moreWrap: { marginTop: spacing.xxl },

  seeMore: { width: 104, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  seeMoreCircle: { borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(230,186,108,0.32)' },
  seeMoreText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },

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
  linkTitle: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: -0.1, color: colors.text },
});
