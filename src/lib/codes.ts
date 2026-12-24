import type { CollectionItem } from '@/types';

/** Payload of the QR labels Sea Cave prints: `seacave://item/<id>` or `seacave://humidor/<id>`. */
export const itemQr = (id: string) => `seacave://item/${id}`;
export const humidorQr = (id: string) => `seacave://humidor/${id}`;

export type ParsedCode =
  | { kind: 'item'; id: string }
  | { kind: 'humidor'; id: string }
  | { kind: 'code'; value: string };

/** Our own QR (scheme or a Sea Cave URL with /item/… or /humidor/…), else a product barcode. */
export function parseCode(raw: string): ParsedCode {
  const value = raw.trim();
  const m = value.match(/^(?:seacave:\/\/|https?:\/\/[^/]+\/)(item|humidor)\/([\w-]+)/i);
  if (m) return { kind: m[1].toLowerCase() as 'item' | 'humidor', id: m[2] };
  return { kind: 'code', value: value.replace(/\s+/g, '') };
}

/** EAN-13 vs UPC-A of the same box (leading 0) count as the same code. */
const norm = (c: string) => c.replace(/^0+(?=\d{12}$)/, '');
export const findByBarcode = (items: CollectionItem[], code: string) =>
  items.find((i) => i.barcode && norm(i.barcode) === norm(code));
