import { View } from 'react-native';

import { backOr } from '@/components/discover';
import { RankedRow } from '@/components/discover/ranked-row';
import { Screen, T, TopBar } from '@/components/ui';
import { TOP_SCANNED } from '@/data/cigar-facts';
import { useStore } from '@/store';
import { spacing } from '@/theme';

const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')} k` : String(n));

export default function TopScanned() {
  const currency = useStore((s) => s.settings.currency);
  return (
    <Screen header={<TopBar title="Les plus scannés" onBack={backOr('/tools')} />}>
      <View style={{ gap: 4, marginTop: spacing.md, marginBottom: spacing.lg }}>
        <T variant="h1">Les plus scannés</T>
        <T variant="bodyMuted">Les bagues que les amateurs photographient le plus.</T>
      </View>
      <View style={{ gap: spacing.sm }}>
        {TOP_SCANNED.map((x, i) => (
          <RankedRow key={x.c.id} rank={i + 1} cigar={x.c} currency={currency} metric={fmt(x.scans)} hint="scans" />
        ))}
      </View>
    </Screen>
  );
}
