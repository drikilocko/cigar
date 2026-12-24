import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useStockAlerts } from '@/lib/alerts';

/** Count of triggered stock alerts + whether any cigar is sold out (red badge). */
export function useStockBadge() {
  const { triggered } = useStockAlerts();
  return { count: triggered.length, out: triggered.some((t) => t.state === 'out') };
}

/** "9+" cap for nav-bar bubbles. */
export const badgeText = (n: number) => (n > 9 ? '9+' : String(n));

const TITLE_PREFIX = /^\(\d+\+?\)\s?/;

/**
 * System-level badge for stock alerts.
 * - Web / PWA: navigator.setAppBadge (installed PWAs on Chrome, Edge, Safari 17+),
 *   plus a "(n) " prefix on document.title so the browser tab shows it too.
 * - Native: expo-notifications is not installed → no app-icon badge (no-op).
 */
export function useAppBadge() {
  const { count } = useStockBadge();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    try {
      if (count > 0) nav.setAppBadge?.(count)?.catch(() => {});
      else nav.clearAppBadge?.()?.catch(() => {});
    } catch {
      /* unsupported / not installed */
    }

    // expo-router rewrites document.title on navigation: re-apply the prefix whenever it changes.
    const apply = () => {
      const base = document.title.replace(TITLE_PREFIX, '');
      const next = count > 0 ? `(${count > 99 ? '99+' : count}) ${base || 'Sea Cave'}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    // Watch the whole <head>: the head manager may swap the <title> node itself.
    const obs = new MutationObserver(apply);
    obs.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => {
      obs.disconnect();
      document.title = document.title.replace(TITLE_PREFIX, '');
    };
  }, [count]);
}
