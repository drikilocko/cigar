import type { GeoPlace, SmokeLog, SubRatings } from '@/types';

export const SUB_RATINGS: { key: keyof SubRatings; label: string }[] = [
  { key: 'flavor', label: 'Saveur' },
  { key: 'aroma', label: 'Arôme' },
  { key: 'construction', label: 'Construction' },
  { key: 'draw', label: 'Tirage' },
  { key: 'burn', label: 'Combustion' },
];

export const PAIRINGS = ['Café', 'Rhum', 'Whisky', 'Cognac', 'Vin', 'Eau', 'Autre'];

export const DURATIONS = [30, 45, 60, 90, 120];

export function durationLabel(min?: number) {
  if (!min) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m.toString().padStart(2, '0')}` : `${h} h`;
}

const TIME_FMT = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const LONG_FMT = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const MONTH_FMT = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export function timeLabel(iso: string) {
  return TIME_FMT.format(new Date(iso));
}

export function longDate(iso: string) {
  return LONG_FMT.format(new Date(iso));
}

/** Key used to group sessions by place (city first, then label). */
export function placeKey(l: SmokeLog): string | null {
  const p = l.location;
  if (!p) return null;
  return p.city ?? p.label ?? `${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`;
}

/** Pairing chips, plus the current value when it is not one of them (so a prefilled value is always visible). */
export function pairingOptions(current?: string) {
  return current && !PAIRINGS.includes(current) ? [...PAIRINGS, current] : PAIRINGS;
}

/** Usual places, most visited first (ties: most recent). One entry per place key, with its latest coordinates. */
export function recentPlaces(logs: SmokeLog[], limit = 3): GeoPlace[] {
  const map = new Map<string, { place: GeoPlace; n: number; last: string }>();
  for (const l of logs) {
    const k = placeKey(l);
    if (!k || !l.location) continue;
    const cur = map.get(k);
    if (!cur) map.set(k, { place: l.location, n: 1, last: l.smokedAt });
    else {
      cur.n++;
      if (l.smokedAt > cur.last) Object.assign(cur, { place: l.location, last: l.smokedAt });
    }
  }
  return [...map.values()]
    .sort((a, b) => b.n - a.n || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map((x) => x.place);
}

/** Short label for a place chip ("Paris" rather than the full address). */
export const placeShort = (p: GeoPlace) => p.city ?? p.label ?? `${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`;
