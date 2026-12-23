/**
 * Location of a smoking session. Best effort: never throws, never blocks saving.
 * Native: expo-location (permission → position → reverse geocode).
 * Web: browser geolocation via expo-location; expo's reverse geocoding is not
 * available on web, so we try OpenStreetMap Nominatim and fall back to coordinates.
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { GeoPlace } from '@/types';

export type PlaceResult =
  | { status: 'ok'; place: GeoPlace }
  | { status: 'denied' }
  | { status: 'unavailable' };

const POSITION_TIMEOUT = 8000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
    );
  });
}

export const coordsLabel = (lat: number, lng: number) => `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

async function reverseNative(latitude: number, longitude: number): Promise<Partial<GeoPlace>> {
  const res = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), 5000);
  const a = res?.[0];
  if (!a) return {};
  const city = a.city ?? a.subregion ?? a.region ?? undefined;
  const local = a.district ?? a.street ?? (a.name && a.name !== city ? a.name : null);
  const parts = [local, city, a.country].filter((x): x is string => !!x);
  return {
    label: parts.length ? Array.from(new Set(parts)).join(', ') : undefined,
    city: city ?? undefined,
    country: a.country ?? undefined,
  };
}

async function reverseWeb(latitude: number, longitude: number): Promise<Partial<GeoPlace>> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=fr&lat=${latitude}&lon=${longitude}`;
  const res = await withTimeout(
    fetch(url, { headers: { Accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)),
    5000,
  );
  const a = res?.address as Record<string, string> | undefined;
  if (!a) return {};
  const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
  const local = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.road;
  const parts = [local, city, a.country].filter((x): x is string => !!x);
  return {
    label: parts.length ? Array.from(new Set(parts)).join(', ') : undefined,
    city,
    country: a.country,
  };
}

/** Full result, distinguishing a permission refusal from a technical failure. */
export async function locateSession(): Promise<PlaceResult> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };

    let pos = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      POSITION_TIMEOUT,
    );
    if (!pos && Platform.OS !== 'web') {
      pos = await withTimeout(Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 }), 2000);
    }
    if (!pos) return { status: 'unavailable' };

    const { latitude, longitude } = pos.coords;
    let extra: Partial<GeoPlace> = {};
    try {
      extra = Platform.OS === 'web' ? await reverseWeb(latitude, longitude) : await reverseNative(latitude, longitude);
    } catch {
      extra = {};
    }
    return {
      status: 'ok',
      place: { latitude, longitude, ...extra, label: extra.label ?? coordsLabel(latitude, longitude) },
    };
  } catch {
    return { status: 'unavailable' };
  }
}

/** Convenience: the place or null. */
export async function getCurrentPlace(): Promise<GeoPlace | null> {
  const r = await locateSession();
  return r.status === 'ok' ? r.place : null;
}

/** URL opening the native maps app (or Google Maps on web) at the given place. */
export function mapsUrl(p: GeoPlace) {
  const ll = `${p.latitude},${p.longitude}`;
  const q = encodeURIComponent(p.label ?? ll);
  if (Platform.OS === 'ios') return `maps:?q=${q}&ll=${ll}`;
  if (Platform.OS === 'android') return `geo:${ll}?q=${ll}(${q})`;
  return `https://www.google.com/maps/search/?api=1&query=${ll}`;
}
