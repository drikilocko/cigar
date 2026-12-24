/**
 * Location of a smoking session. Best effort: never throws, never blocks saving.
 *
 * Every failure is diagnosed so the UI can say exactly what to do:
 *  - prompt       permission never asked (we wait for the user's tap instead of popping a dialog)
 *  - denied       permission refused (browser / OS setting to change)
 *  - nogps        location services of the phone are off / position unavailable
 *  - timeout      no fix in time (indoors, cellar…)
 *  - insecure     web page served over plain http on a LAN IP: browsers block geolocation
 *                 on non-HTTPS origins (localhost excepted), whatever the user does
 *  - unsupported  no geolocation API at all
 *
 * Native: expo-location (services → permission → position → reverse geocode).
 * Web: navigator.geolocation directly (precise error codes), reverse geocoding through
 * OpenStreetMap Nominatim, falling back to coordinates.
 */
import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import type { GeoPlace } from '@/types';

export type LocFailure = 'prompt' | 'denied' | 'nogps' | 'timeout' | 'insecure' | 'unsupported';

/** UI state of a place capture: 'off' = disabled in Sea Cave's settings, 'removed' = the user dropped it. */
export type SessionLocState = 'idle' | 'loading' | 'ok' | 'removed' | 'off' | LocFailure | 'unavailable';

export type PlaceResult = { status: 'ok'; place: GeoPlace } | { status: LocFailure };

const POSITION_TIMEOUT = 8000;
const MAX_AGE = 5 * 60_000;
const OPT_IN_KEY = 'vitola.geo.optin';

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

/** A place typed by hand (no GPS): coordinates are meaningless, `manual` says so. */
export function manualPlace(label: string): GeoPlace {
  return { latitude: 0, longitude: 0, label: label.trim(), manual: true };
}

/* ---------------- Environment ---------------- */

export type GeoEnv =
  | 'ios-app'
  | 'android-app'
  | 'ios-safari'
  | 'ios-pwa'
  | 'ios-chrome'
  | 'android-chrome'
  | 'android-pwa'
  | 'desktop-mac'
  | 'desktop';

export function geoEnv(): GeoEnv {
  if (Platform.OS === 'ios') return 'ios-app';
  if (Platform.OS === 'android') return 'android-app';
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  const standalone =
    (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (ios) return standalone ? 'ios-pwa' : /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-chrome' : 'ios-safari';
  if (/Android/i.test(ua)) return standalone ? 'android-pwa' : 'android-chrome';
  return /Mac OS X/.test(ua) ? 'desktop-mac' : 'desktop';
}

/** False when the page is served over http on a non-localhost origin (geolocation is blocked there). */
export function isSecureOrigin(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return true;
  return window.isSecureContext !== false;
}

function optedIn(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(OPT_IN_KEY) === '1';
  } catch {
    return false;
  }
}
function setOptIn(v: boolean) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (v) localStorage.setItem(OPT_IN_KEY, '1');
    else localStorage.removeItem(OPT_IN_KEY);
  } catch {
    /* private mode */
  }
}

/* ---------------- Permission status (never prompts) ---------------- */

export type PermissionStatus = 'granted' | 'prompt' | 'denied' | 'nogps' | 'insecure' | 'unsupported';

async function webPermission(): Promise<'granted' | 'prompt' | 'denied'> {
  try {
    const st = await withTimeout(navigator.permissions.query({ name: 'geolocation' as PermissionName }), 1500);
    if (st?.state === 'granted' || st?.state === 'denied') return st.state;
  } catch {
    /* Permissions API missing (old Safari): unknown → prompt */
  }
  return 'prompt';
}

/** Current situation without asking anything (for the Settings row and the silent first attempt). */
export async function checkLocation(): Promise<PermissionStatus> {
  try {
    if (Platform.OS === 'web') {
      if (!isSecureOrigin()) return 'insecure';
      if (typeof navigator === 'undefined' || !navigator.geolocation) return 'unsupported';
      return await webPermission();
    }
    if (!(await withTimeout(Location.hasServicesEnabledAsync(), 2000))) return 'nogps';
    const p = await Location.getForegroundPermissionsAsync();
    if (p.granted) return 'granted';
    return p.status === 'undetermined' || p.canAskAgain ? 'prompt' : 'denied';
  } catch {
    return 'prompt';
  }
}

/* ---------------- Reverse geocoding ---------------- */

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

/* ---------------- Position ---------------- */

type Coords = { latitude: number; longitude: number };
type WebFix = { ok: true; coords: Coords } | { ok: false; code: number };

function webFix(high: boolean, timeout: number): Promise<WebFix> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: WebFix) => {
      if (done) return;
      done = true;
      clearTimeout(guard);
      resolve(v);
    };
    // The `timeout` option only starts once permission is granted: if the user leaves the
    // browser prompt open, this guard ends the wait.
    const guard = setTimeout(() => finish({ ok: false, code: 3 }), timeout + 25_000);
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => finish({ ok: true, coords: { latitude: p.coords.latitude, longitude: p.coords.longitude } }),
        (e) => finish({ ok: false, code: e?.code ?? 2 }),
        { enableHighAccuracy: high, timeout, maximumAge: MAX_AGE },
      );
    } catch {
      finish({ ok: false, code: 2 });
    }
  });
}

async function positionWeb(ask: boolean): Promise<Coords | LocFailure> {
  if (!isSecureOrigin()) return 'insecure';
  if (typeof navigator === 'undefined' || !navigator.geolocation) return 'unsupported';
  const perm = await webPermission();
  if (perm === 'denied') {
    setOptIn(false);
    return 'denied';
  }
  // Never pop the browser dialog unannounced: the first time, the user taps « Activer ».
  if (perm === 'prompt' && !ask && !optedIn()) return 'prompt';

  let r = await webFix(true, POSITION_TIMEOUT);
  if (!r.ok && r.code !== 1) r = await webFix(false, POSITION_TIMEOUT); // GPS failed: Wi-Fi / cell position
  if (r.ok) {
    setOptIn(true);
    return r.coords;
  }
  if (r.code === 1) {
    setOptIn(false);
    return 'denied';
  }
  return r.code === 3 ? 'timeout' : 'nogps';
}

async function positionNative(ask: boolean): Promise<Coords | LocFailure> {
  const services = await withTimeout(Location.hasServicesEnabledAsync(), 2000);
  if (services === false) return 'nogps';

  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) {
    if (perm.status === 'undetermined' && !ask) return 'prompt';
    if (!perm.canAskAgain) return 'denied';
    perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return 'denied';
  }

  const recent = await withTimeout(Location.getLastKnownPositionAsync({ maxAge: MAX_AGE, requiredAccuracy: 300 }), 1500);
  if (recent) return recent.coords;
  const pos =
    (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), POSITION_TIMEOUT)) ??
    (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), POSITION_TIMEOUT)) ??
    (await withTimeout(Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 }), 1500));
  if (pos) return pos.coords;
  const still = await withTimeout(Location.hasServicesEnabledAsync(), 1500);
  return still === false ? 'nogps' : 'timeout';
}

/**
 * Locate the session. `ask: false` = silent attempt (on opening a form): succeeds only if the
 * permission is already granted (or the user opted in before), otherwise returns 'prompt'.
 */
export async function locateSession(opts: { ask?: boolean } = {}): Promise<PlaceResult> {
  const ask = opts.ask ?? true;
  try {
    const r = Platform.OS === 'web' ? await positionWeb(ask) : await positionNative(ask);
    if (typeof r === 'string') return { status: r };
    const { latitude, longitude } = r;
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
    return { status: 'nogps' };
  }
}

/** Convenience: the place or null. */
export async function getCurrentPlace(): Promise<GeoPlace | null> {
  const r = await locateSession();
  return r.status === 'ok' ? r.place : null;
}

/** Native only: open the app's page in the OS settings. */
export function openLocationSettings() {
  if (Platform.OS !== 'web') Linking.openSettings().catch(() => {});
}

/** Android only: system dialog « Activer la position ? ». Resolves true when it was turned on. */
export async function enableDeviceLocation(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    await Location.enableNetworkProviderAsync();
    return true;
  } catch {
    return false;
  }
}

/* ---------------- Help copy ---------------- */

export type HelpAction = 'ask' | 'retry' | 'settings' | 'enable';
export type LocationHelpCopy = { title: string; body: string; steps?: string[]; action?: { kind: HelpAction; label: string } };

function deniedSteps(env: GeoEnv): string[] {
  switch (env) {
    case 'ios-app':
      return ['Réglages › Sea Cave › Position', 'Choisissez « Lorsque l’app est active »'];
    case 'android-app':
      return ['Paramètres › Applications › Sea Cave › Autorisations', 'Position › « Autoriser seulement si l’appli est utilisée »'];
    case 'ios-safari':
    case 'ios-pwa':
      return [
        'Réglages › Confidentialité et sécurité › Service de localisation : activé',
        'Plus bas : Sites web Safari › « Lorsque l’app est active »',
        env === 'ios-pwa'
          ? 'Revenez dans Sea Cave et touchez « Réessayer »'
          : 'Dans Safari, touchez « aA » › Réglages du site web › Position › Autoriser',
      ];
    case 'ios-chrome':
      return [
        'Réglages › Confidentialité et sécurité › Service de localisation : activé',
        'Plus bas : Chrome › « Lorsque l’app est active »',
      ];
    case 'android-chrome':
      return [
        'Touchez l’icône à gauche de l’adresse (cadenas ou réglages)',
        'Autorisations › Position › Autoriser',
        'Vérifiez que « Position » est allumée dans le volet rapide',
      ];
    case 'android-pwa':
      return [
        'Chrome › ⋮ › Paramètres › Paramètres des sites › Position',
        'Autorisez le site de Sea Cave',
        'Vérifiez que « Position » est allumée dans le volet rapide',
      ];
    case 'desktop-mac':
      return [
        'Cliquez sur l’icône à gauche de l’adresse › Position › Autoriser',
        'Réglages Système › Confidentialité et sécurité › Service de localisation › votre navigateur',
      ];
    default:
      return [
        'Cliquez sur l’icône à gauche de l’adresse › Position › Autoriser',
        'Windows : Paramètres › Confidentialité et sécurité › Localisation : activé',
      ];
  }
}

function gpsSteps(env: GeoEnv): string[] | undefined {
  if (env.startsWith('ios')) return ['Réglages › Confidentialité et sécurité › Service de localisation : activé'];
  if (env.startsWith('android')) return ['Faites glisser le volet du haut de l’écran', 'Touchez « Position » pour l’allumer'];
  if (env === 'desktop-mac') return ['Réglages Système › Confidentialité et sécurité › Service de localisation : activé'];
  return ['Windows : Paramètres › Confidentialité et sécurité › Localisation : activé'];
}

/** What to tell the user for a failed state (French, short, with the exact steps for their device). */
export function locationHelp(state: LocFailure | 'unavailable', env: GeoEnv = geoEnv()): LocationHelpCopy {
  const app = env === 'ios-app' || env === 'android-app';
  switch (state) {
    case 'prompt':
      return {
        title: 'Où fumez-vous ?',
        body: 'Sea Cave peut noter le lieu automatiquement. Votre position reste sur cet appareil.',
        action: { kind: 'ask', label: 'Activer la localisation' },
      };
    case 'denied':
      return {
        title: 'Localisation désactivée',
        body: app ? 'Sea Cave n’a pas accès à votre position.' : 'Le navigateur bloque la position pour Sea Cave.',
        steps: deniedSteps(env),
        action: app ? { kind: 'settings', label: 'Ouvrir les Réglages' } : { kind: 'retry', label: 'Réessayer' },
      };
    case 'nogps':
    case 'unavailable':
      return {
        title: 'Allumez la localisation de votre téléphone',
        body: 'Votre position est introuvable : le service de localisation semble éteint.',
        steps: env === 'android-app' ? undefined : gpsSteps(env),
        action: env === 'android-app' ? { kind: 'enable', label: 'Allumer la position' } : { kind: 'retry', label: 'Réessayer' },
      };
    case 'timeout':
      return {
        title: 'Position trop longue à obtenir',
        body: 'Signal faible (intérieur, cave…). Vérifiez que la localisation est allumée, ou choisissez le lieu plus bas.',
        action: { kind: 'retry', label: 'Réessayer' },
      };
    case 'insecure':
      return {
        title: 'Position bloquée sur cette adresse',
        body:
          'Vous ouvrez Sea Cave en http:// sur le réseau local : les navigateurs n’autorisent la position que sur une adresse https:// ou dans l’app mobile Sea Cave. Saisissez le lieu à la main.',
      };
    case 'unsupported':
      return {
        title: 'Position non disponible',
        body: 'Ce navigateur ne donne pas accès à la position. Saisissez le lieu à la main.',
      };
  }
}

/** Run the action of a help card. Resolves when a new location attempt makes sense. */
export async function runHelpAction(kind: HelpAction): Promise<'locate' | 'none'> {
  if (kind === 'settings') {
    openLocationSettings();
    return 'none';
  }
  if (kind === 'enable') {
    return (await enableDeviceLocation()) ? 'locate' : 'none';
  }
  return 'locate';
}

/** URL opening the native maps app (or Google Maps on web) at the given place. */
export function mapsUrl(p: GeoPlace) {
  if (p.manual) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.label ?? '')}`;
  const ll = `${p.latitude},${p.longitude}`;
  const q = encodeURIComponent(p.label ?? ll);
  if (Platform.OS === 'ios') return `maps:?q=${q}&ll=${ll}`;
  if (Platform.OS === 'android') return `geo:${ll}?q=${ll}(${q})`;
  return `https://www.google.com/maps/search/?api=1&query=${ll}`;
}
