import type { SmokeLog, SubRatings } from '@/types';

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
