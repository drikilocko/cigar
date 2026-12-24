import { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { lazyDateFormat } from '@/i18n/lang';
import { useT } from '@/i18n';
import { useStore } from '@/store';
import { colors, fonts, radius } from '@/theme';

const MONTHS = 6;
const BAR_H = 64;
const MONTH_FMT = lazyDateFormat({ month: 'narrow' });

/**
 * Minimal consumption chart: one rounded band per month (last 6 months), current month in
 * gold. Counts cigars that left the cave (smoked, shared, gifted…) plus tastings logged
 * without a stock move. No grid, no axis: just the bands, a tiny month letter, the total.
 */
export const ConsumptionChart = memo(function ConsumptionChart({
  itemIds,
  catalogId,
}: {
  itemIds: string[];
  catalogId?: string;
}) {
  const t = useT();
  const moves = useStore((s) => s.moves);
  const logs = useStore((s) => s.logs);

  const data = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: MONTHS }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - k), 1);
      return { key: d.getFullYear() * 12 + d.getMonth(), date: d, n: 0 };
    });
    const first = buckets[0].key;
    const add = (iso: string, q: number) => {
      const d = new Date(iso);
      const k = d.getFullYear() * 12 + d.getMonth() - first;
      if (k >= 0 && k < MONTHS) buckets[k].n += q;
    };
    const ids = new Set(itemIds);
    const linked = new Set<string>();
    for (const m of moves) {
      if (m.reason === 'added' || !ids.has(m.itemId)) continue;
      add(m.createdAt, m.quantity);
      if (m.logId) linked.add(m.logId);
    }
    for (const l of logs) {
      if (linked.has(l.id)) continue;
      if ((l.itemId && ids.has(l.itemId)) || (catalogId && l.catalogId === catalogId)) add(l.smokedAt, 1);
    }
    const max = Math.max(1, ...buckets.map((b) => b.n));
    const total = buckets.reduce((a, b) => a + b.n, 0);
    return { buckets, max, total };
  }, [moves, logs, itemIds, catalogId]);

  // Bands grow from the bottom, one after another.
  const grow = useRef(data.buckets.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.stagger(
      55,
      grow.map((v) => Animated.spring(v, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 14, bounciness: 4 })),
    ).start();
  }, [grow]);

  return (
    <View style={styles.wrap} accessibilityLabel={t('Consommation sur 6 mois : {n}', { n: data.total })}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('Consommation')}</Text>
        <Text style={styles.total}>{data.total}</Text>
      </View>
      <View style={styles.bars}>
        {data.buckets.map((b, k) => {
          const last = k === MONTHS - 1;
          const h = b.n ? Math.max(8, (b.n / data.max) * BAR_H) : 4;
          return (
            <View key={b.key} style={styles.col}>
              <View style={styles.track}>
                <Animated.View
                  style={[
                    styles.bar,
                    { height: h, backgroundColor: !b.n ? colors.border : last ? colors.gold : 'rgba(230,186,108,0.34)' },
                    { transformOrigin: 'bottom', transform: [{ scaleY: grow[k] }] },
                  ]}
                />
              </View>
              <Text style={[styles.month, last && { color: colors.gold }]}>{MONTH_FMT.format(b.date).toUpperCase()}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0.4, color: colors.textMuted },
  total: { fontFamily: fonts.display, fontSize: 22, color: colors.text },
  bars: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  track: { height: BAR_H, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: radius.sm, borderCurve: 'continuous' },
  month: { fontFamily: fonts.medium, fontSize: 10, color: colors.textFaint },
});
