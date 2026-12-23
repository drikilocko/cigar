/**
 * Native: no-op. Web implementation lives in pwa.web.ts (service worker + install prompt).
 */
export function registerServiceWorker() {}

export type InstallState = { canPrompt: boolean; isStandalone: boolean; isIOS: boolean };

export function getInstallState(): InstallState {
  return { canPrompt: false, isStandalone: true, isIOS: false };
}

export async function promptInstall(): Promise<boolean> {
  return false;
}

export function onInstallStateChange(_cb: (s: InstallState) => void): () => void {
  return () => {};
}
