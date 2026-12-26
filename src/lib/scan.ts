import Constants from 'expo-constants';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { convertPrice } from '@/lib/format';
import type { Settings, Strength, Vitola, WrapperShade } from '@/types';

/** What the AI returns for one photo (contract of POST /api/scan). */
export type ScanResult = {
  /** False when the photo shows something else than a cigar (AI only; absent = yes). */
  isCigar?: boolean;
  identified: boolean;
  confidence: number;
  catalogId: string;
  brand: string;
  line: string;
  vitola: Vitola | 'Autre';
  lengthIn: number;
  ringGauge: number;
  country: string;
  wrapper: string;
  wrapperShade: WrapperShade;
  binder: string;
  filler: string;
  strength: Strength;
  flavors: string[];
  pairings: string[];
  priceEstimate: number;
  /** Box price (EUR) and cigars per box; 0 when unknown (older servers omit them). */
  priceBox?: number;
  boxCount?: number;
  description: string;
  tips: string;
};

export type ScanError = 'no_key' | 'offline' | 'refused' | 'rate_limited' | 'too_large' | 'failed';

/**
 * Where the scan API lives.
 * - Web: same origin (the PC server serves both the app and /api/scan).
 * - Native (Expo Go / dev build): EXPO_PUBLIC_API_URL, else the dev machine's IP on port 5055.
 */
export function scanApiBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web') return '';
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:5055` : '';
}

/** Scan upload size: small enough to send fast, still sharp enough to read a band. */
export const SCAN_MAX = 768;

/**
 * Web: draw any image/video frame to ≤768 px, in colour (band colours help recognition), JPEG 0.6 (~50–90 KB).
 */
export function toScanJpeg(src: CanvasImageSource, w: number, h: number): { uri: string; base64: string } {
  const scale = Math.min(1, SCAN_MAX / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const uri = c.toDataURL('image/jpeg', 0.6);
  return { uri, base64: uri.split(',')[1] ?? '' };
}

/** Prepare a picked photo for the scan: ≤768 px colour JPEG. */
export async function prepareImage(uri: string): Promise<{ base64: string; uri: string }> {
  if (Platform.OS === 'web') {
    const img = new window.Image();
    img.src = uri;
    await img.decode();
    return toScanJpeg(img, img.naturalWidth, img.naturalHeight);
  }
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: SCAN_MAX });
  const out = await (await ctx.renderAsync()).saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
  return { base64: out.base64 ?? '', uri: out.uri };
}

export async function scanCigar(base64: string, signal?: AbortSignal, barcode?: string): Promise<{ ok: true; result: ScanResult } | { ok: false; error: ScanError }> {
  let res: Response;
  try {
    res = await fetch(`${scanApiBase()}/api/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64, mediaType: 'image/jpeg', barcode }),
      signal,
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON (e.g. static host without the API) */
  }
  if (res.ok && body && typeof body === 'object' && 'brand' in body) return { ok: true, result: body as ScanResult };
  const code = (body as { error?: string } | null)?.error;
  if (code === 'no_key' || code === 'refused' || code === 'rate_limited' || code === 'too_large') return { ok: false, error: code };
  if (res.status === 404 || res.status === 405 || !body) return { ok: false, error: 'offline' };
  return { ok: false, error: 'failed' };
}

/**
 * Best price for a scanned cigar, in the user's currency: the catalogue reference when the
 * cigar is in it, else the AI estimate (EUR).
 */
export function scanPrice(r: Pick<ScanResult, 'priceEstimate' | 'priceBox' | 'boxCount'>, cat: { priceSingle: number; priceBox?: number; currency?: 'EUR' | 'USD' } | undefined, to: Settings['currency']) {
  const from = cat ? cat.currency ?? 'EUR' : 'EUR';
  const unit = convertPrice(cat?.priceSingle || r.priceEstimate || 0, cat?.priceSingle ? from : 'EUR', to);
  const box = convertPrice(cat?.priceBox || r.priceBox || 0, cat?.priceBox ? from : 'EUR', to);
  const count = r.boxCount || (unit > 0 && box > 0 ? Math.round(box / unit) : 0);
  return { unit, box, count };
}

/** The scan photo handed to the add form (too big for a URL param). Read once. */
let pendingPhoto: string | undefined;
export const setPendingPhoto = (uri?: string) => {
  pendingPhoto = uri;
};
export const takePendingPhoto = () => {
  const p = pendingPhoto;
  pendingPhoto = undefined;
  return p;
};
