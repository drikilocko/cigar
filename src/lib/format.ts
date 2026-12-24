import { getLang, localeOf } from '@/i18n/lang';
import type { Settings } from '@/types';

/** Formatting follows the UI language (fr-FR / en-US). */
const locale = () => localeOf(getLang());

// Perf: building an Intl formatter is expensive (~0.3 ms each on a phone, called per
// list row on every render) — create one per currency/pattern and reuse it.
const moneyFmt = new Map<string, Intl.NumberFormat>();
const dateFmt = new Map<string, Intl.DateTimeFormat>();
const dtf = (key: string, opts: Intl.DateTimeFormatOptions) => {
  const k = getLang() + key;
  let f = dateFmt.get(k);
  if (!f) dateFmt.set(k, (f = new Intl.DateTimeFormat(locale(), opts)));
  return f;
};

export function money(value: number, currency: Settings['currency'] = 'EUR') {
  try {
    const k = getLang() + currency;
    let f = moneyFmt.get(k);
    if (!f) {
      f = new Intl.NumberFormat(locale(), {
        style: 'currency',
        currency,
        maximumFractionDigits: currency === 'XOF' ? 0 : 2,
      });
      moneyFmt.set(k, f);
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

/** Approximate rates against the euro (XOF is pegged). Only for estimates shown with « ≈ ». */
const PER_EUR: Record<Settings['currency'], number> = { EUR: 1, USD: 1.08, XOF: 655.957, CAD: 1.47, GBP: 0.85 };

/** Convert a price between currencies (estimate). */
export function convertPrice(value: number, from: Settings['currency'], to: Settings['currency']) {
  if (!value || from === to) return value;
  return (value / PER_EUR[from]) * PER_EUR[to];
}
