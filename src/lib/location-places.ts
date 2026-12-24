/** Recent / usual places, from both the journal and the stock exits, so a typed place is remembered. */
import { useMemo } from 'react';

import { useStore } from '@/store';
import type { GeoPlace } from '@/types';

export const placeName = (p: GeoPlace) =>
  p.city ?? p.label ?? (p.manual ? '' : `${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`);

export const placeTitle = (p: GeoPlace) =>
  p.label ?? (p.manual ? '' : `${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)}`);

/** Most used first (ties: most recent). One entry per name. */
export function mergePlaces(entries: { place?: GeoPlace; at: string }[], limit = 4): GeoPlace[] {
  const map = new Map<string, { place: GeoPlace; n: number; last: string }>();
  for (const e of entries) {
    if (!e.place) continue;
    const name = placeName(e.place).trim();
    if (!name) continue;
    const k = name.toLowerCase();
    const cur = map.get(k);
    if (!cur) map.set(k, { place: e.place, n: 1, last: e.at });
    else {
      cur.n++;
      if (e.at > cur.last) Object.assign(cur, { place: e.place, last: e.at });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.n - a.n || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map((x) => x.place);
}

export function useRecentPlaces(limit = 4, exclude?: string): GeoPlace[] {
  const logs = useStore((s) => s.logs);
  const moves = useStore((s) => s.moves);
  return useMemo(
    () =>
      mergePlaces(
        [
          ...logs.filter((l) => l.id !== exclude).map((l) => ({ place: l.location, at: l.smokedAt })),
          ...moves.map((m) => ({ place: m.location, at: m.createdAt })),
        ],
        limit,
      ),
    [logs, moves, limit, exclude],
  );
}
