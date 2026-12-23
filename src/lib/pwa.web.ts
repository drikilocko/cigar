/**
 * Web / PWA: service worker registration + "install as an app" support.
 * - Android / desktop Chrome & Edge: `beforeinstallprompt` → native install dialog.
 * - iOS Safari: no prompt API → the UI shows "Partager → Sur l'écran d'accueil".
 */
export type InstallState = { canPrompt: boolean; isStandalone: boolean; isIOS: boolean };

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<(s: InstallState) => void>();
let wired = false;

const hasWindow = () => typeof window !== 'undefined';

function detectIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as Mac; detect touch support.
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && (navigator.maxTouchPoints ?? 0) > 1);
}

function detectStandalone() {
  if (!hasWindow()) return false;
  return (
    installed ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function getInstallState(): InstallState {
  return { canPrompt: !!deferred && !detectStandalone(), isStandalone: detectStandalone(), isIOS: detectIOS() };
}

const emit = () => {
  const s = getInstallState();
  listeners.forEach((cb) => cb(s));
};

function wire() {
  if (wired || !hasWindow()) return;
  wired = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our own "Installer" button
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    emit();
  });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', emit);
}

// Capture the event as early as possible (it can fire before React mounts the settings screen).
wire();

export function registerServiceWorker() {
  wire();
  if (!hasWindow() || !('serviceWorker' in navigator)) return;
  if (__DEV__) return; // avoid stale caches while developing
  const register = () => navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  // Defer until the page is fully loaded so registration never competes with FCP/LCP.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const evt = deferred;
  deferred = null;
  try {
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === 'accepted') installed = true;
    return outcome === 'accepted';
  } catch {
    return false;
  } finally {
    emit();
  }
}

export function onInstallStateChange(cb: (s: InstallState) => void): () => void {
  wire();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
