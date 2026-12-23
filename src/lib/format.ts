import type { Settings } from '@/types';

const LOCALE = 'fr-FR';

// Perf: building an Intl formatter is expensive (~0.3 ms each on a phone, called per
// list row on every render) — create one per currency/pattern and reuse it.
const moneyFmt = new Map<string, Intl.NumberFormat>();
const dateFmt = new Map<string, Intl.DateTimeFormat>();
const dtf = (key: string, opts: Intl.DateTimeFormatOptions) => {
  let f = dateFmt.get(key);
  if (!f) dateFmt.set(key, (f = new Intl.DateTimeFormat(LOCALE, opts)));
  return f;
};

export function money(value: number, currency: Settings['currency'] = 'EUR') {
  try {
    let f = moneyFmt.get(currency);
    if (!f) {
      f = new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        maximumFractionDigits: currency === 'XOF' ? 0 : 2,
      });
      moneyFmt.set(currency, f);
    }
    return f.format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function shortDate(iso: string) {
  return dtf('dmy', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function dayMonth(iso: string) {
  const d = new Date(iso);
  return {
    day: d.getDate().toString(),
    month: dtf('m', { month: 'short' }).format(d).replace('.', '').toUpperCase(),
  };
}

export function relativeDays(iso: string, now = Date.now()) {
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return 'hier';
  if (days < 30) return `il y a ${days} j`;
  const months = Math.floor(days / 30);
  if (months < 12) return `il y a ${months} mois`;
  return `il y a ${Math.floor(months / 12)} an${months >= 24 ? 's' : ''}`;
}

export function sizeLabel(lengthIn: number, ring: number) {
  const mm = Math.round(lengthIn * 25.4);
  return `${mm} mm × ${ring}`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Belle nuit';
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}
