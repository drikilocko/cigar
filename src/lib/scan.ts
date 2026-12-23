import Constants from 'expo-constants';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import type { Strength, Vitola, WrapperShade } from '@/types';

/** What the AI returns for one photo (contract of POST /api/scan). */
export type ScanResult = {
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

/** Downscale to ≤1280 px JPEG before upload: fast on mobile data and well under the API image limit. */
export async function prepareImage(uri: string): Promise<{ base64: string; uri: string }> {
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize({ width: 1280 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
  return { base64: out.base64 ?? '', uri: out.uri };
}

export async function scanCigar(base64: string, signal?: AbortSignal): Promise<{ ok: true; result: ScanResult } | { ok: false; error: ScanError }> {
  let res: Response;
  try {
    res = await fetch(`${scanApiBase()}/api/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64, mediaType: 'image/jpeg' }),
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
