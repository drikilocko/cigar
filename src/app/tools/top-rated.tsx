import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { backOr, useGutter } from '@/components/discover';
import { RankedRow } from '@/components/discover/ranked-row';
import { Chip, Screen, Segmented, StickyBar, T, TopBar } from '@/components/ui';
import { STRENGTH_GROUPS, topRated } from '@/data/cigar-facts';
import { useStore } from '@/store';
import { spacing } from '@/theme';

type Period = 'all' | 'week';

export default function TopRated() {
  const gutter = useGutter();
  const currency = useStore((s) => s.settings.currency);
  const [period, setPeriod] = useState<Period>('all');
  const [group, setGroup] = useState<(typeof STRENGTH_GROUPS)[number]['key']>('all');
  const list = useMemo(
    () => topRated(period, STRENGTH_GROUPS.find((g) => g.key === group)!.strengths),
    [period, group],
  );

  return (
    <Screen header={<TopBar title="Les mieux notés" onBack={backOr('/tools')} />} stickyHeaderIndices={[1]}>
      <View style={{ gap: 4, marginTop: spacing.md, marginBottom: spacing.md }}>
        <T variant="h1">Classement</T>
        <T variant="bodyMuted">Selon les notes de la communauté.</T>
      </View>
      <StickyBar>
        <Segmented
          options={[
            { key: 'all', label: 'Tous temps' },
            { key: 'week', label: 'Cette semaine' },
          ]}
          value={period}
          onChange={setPeriod}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.bleed, { marginHorizontal: -gutter }]} contentContainerStyle={[styles.chips, { paddingHorizontal: gutter }]}>
          {STRENGTH_GROUPS.map((g) => (
            <Chip key={g.key} label={g.label} selected={group === g.key} onPress={() => setGroup(g.key)} />
          ))}
        </ScrollView>
      </StickyBar>
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        {list.map((x, i) => (
          <RankedRow
            key={x.c.id}
            rank={i + 1}
            cigar={x.c}
            currency={currency}
            metric={x.score.toFixed(2).replace('.', ',')}
            hint={period === 'week' ? 'cette semaine' : '/ 5'}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -spacing.xl, flexGrow: 0 },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.xl },
});
