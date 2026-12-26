import { VITOLAS, type Strength, type Vitola } from '@/types';

import { convertPrice } from './format';
import type { ScanResult } from './scan';
import { resultFromName } from './text-match';
import type { UpcProduct } from './upc';

const COUNTRIES: [RegExp, string][] = [
  [/dominican/i, 'République dominicaine'], [/nicaragu/i, 'Nicaragua'], [/hondur/i, 'Honduras'], [/cuba|habana/i, 'Cuba'],
  [/mexic/i, 'Mexique'], [/ecuador/i, 'Équateur'], [/brazil/i, 'Brésil'], [/cameroon/i, 'Cameroun'], [/costa rica/i, 'Costa Rica'],
  [/united states|\bu\.?s\.?a\b|made in usa|connecticut|pennsylvania/i, 'États-Unis'],
];

/**
 * A cigar that exists but is not in our catalogue: build its sheet from the product data
 * (format, size, origin, strength and shop price when the text says so). The rest stays editable.
 */
export function productToResult(p: UpcProduct): ScanResult {
  const base = resultFromName(p.brand, p.title);
  const text = `${p.title} ${p.description}`;
  const vitola = ([...VITOLAS].sort((a, b) => b.length - a.length).find((v) => new RegExp(`\\b${v}s?\\b`, 'i').test(text)) ?? 'Autre') as Vitola | 'Autre';
  const size = text.match(/(\d{1,2}(?:[.,]\d{1,3})?)\s*(?:"|″|in(?:ch(?:es)?)?\.?)?\s*[x×]\s*(\d{2})\b/i);
  const country = COUNTRIES.find(([re]) => re.test(text))?.[1] ?? '';
  const strength: Strength | undefined = /medium[\s-]*(?:to[\s-]*)?full/i.test(text)
    ? 'Moyenne-Corsée'
    : /mild[\s-]*(?:to[\s-]*)?medium/i.test(text)
    ? 'Légère-Moyenne'
    : /full[\s-]*(?:bodied|strength)/i.test(text)
    ? 'Corsée'
    : /medium[\s-]*(?:bodied|strength)/i.test(text)
    ? 'Moyenne'
    : /\bmild\b/i.test(text)
    ? 'Légère'
    : undefined;
  return {
    ...base,
    confidence: 75,
    vitola,
    lengthIn: size ? Number(size[1].replace(',', '.')) : 0,
    ringGauge: size ? Number(size[2]) : 0,
    country,
    ...(strength && { strength }),
    priceBox: p.priceUsd ? Math.round(convertPrice(p.priceUsd, 'USD', 'EUR') * 100) / 100 : 0,
    description: p.description,
  };
}
