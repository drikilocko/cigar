import { useMemo } from 'react';

import { stockOf, useStore } from '@/store';
import { colors } from '@/theme';
import type { CollectionItem } from '@/types';

export type AlertState = 'none' | 'ok' | 'low' | 'out' | 'muted';

/** Stock alert state of one cigar. */
export function alertState(item: CollectionItem): AlertState {
  const a = item.stockAlert;
  if (!a) return 'none';
  if (a.muted) return 'muted';
  const n = stockOf(item);
  if (n === 0) return 'out';
  return n <= a.threshold ? 'low' : 'ok';
}

export const isTriggered = (s: AlertState) => s === 'low' || s === 'out';

export const ALERT_META: Record<AlertState, { label: string; fg: string; bg: string }> = {
  none: { label: '', fg: colors.text, bg: 'rgba(15,11,8,0.72)' },
  ok: { label: 'Surveillé', fg: colors.success, bg: 'rgba(15,11,8,0.72)' },
  low: { label: 'Stock bas', fg: colors.onGold, bg: colors.ember },
  out: { label: 'Épuisé', fg: '#fff', bg: colors.danger },
  muted: { label: 'En pause', fg: colors.textMuted, bg: 'rgba(15,11,8,0.72)' },
};

/** All cigars with an alert, triggered first (out, then low), then watched. */
export function useStockAlerts() {
  const items = useStore((s) => s.items);
  return useMemo(() => {
    const rank: Record<AlertState, number> = { out: 0, low: 1, ok: 2, muted: 3, none: 4 };
    const withAlert = items
      .filter((i) => i.stockAlert)
      .map((item) => ({ item, state: alertState(item), stock: stockOf(item) }))
      .sort((a, b) => rank[a.state] - rank[b.state] || a.stock - b.stock);
    return {
      list: withAlert,
      triggered: withAlert.filter((a) => isTriggered(a.state)),
      withoutAlert: items.filter((i) => !i.stockAlert),
    };
  }, [items]);
}

/**
 * Outline for a cigar card by alert state — single source of truth so every
 * card (cave grid, discover, home rail, alerts) looks the same.
 *  out → red 2px, low → ember 2px, otherwise null (keep the card's own border).
 */
export function alertOutline(state: AlertState): { borderColor: string; borderWidth: number } | null {
  if (state === 'out') return { borderColor: colors.danger, borderWidth: 2 };
  if (state === 'low') return { borderColor: colors.ember, borderWidth: 2 };
  return null;
}
