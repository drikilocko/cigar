import { useEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

const SMOOTH_ENABLED = false;

type ScrollHost = { getScrollableNode?: () => unknown } | HTMLElement | null;

/**
 * Lenis smooth scrolling for a ScrollView — desktop web only (mouse wheel / trackpad).
 * Touch devices keep their native scrolling (already smooth, and Lenis on touch feels laggy).
 * Inner horizontal rails keep their own scroll: mark any element with `data-lenis-prevent`
 * to opt it out.
 */
export function useSmoothScroll(ref: RefObject<ScrollHost | unknown>) {
  useEffect(() => {
    // Disabled: Lenis on the RN-web ScrollView swallowed mouse-wheel scrolling (0 px moved).
    // Native wheel scrolling (already smooth in Chrome/Edge/Safari) is used instead.
    if (!SMOOTH_ENABLED) return;
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = ref.current as ScrollHost;
    const node = (host && typeof (host as { getScrollableNode?: () => unknown }).getScrollableNode === 'function'
      ? (host as { getScrollableNode: () => unknown }).getScrollableNode()
      : host) as HTMLElement | null;
    if (!node || !(node instanceof HTMLElement) || !node.firstElementChild) return;
    let lenis: { destroy: () => void } | null = null;
    let cancelled = false;
    import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      lenis = new Lenis({
        wrapper: node,
        content: node.firstElementChild as HTMLElement,
        lerp: 0.11,
        wheelMultiplier: 1,
        smoothWheel: true,
        autoRaf: true,
        // Let horizontal rails, sheets and fields scroll natively.
        prevent: (el: HTMLElement) =>
          !!el.closest?.('[data-lenis-prevent], textarea, input, [role="dialog"]') ||
          (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)),
      });
    });
    return () => {
      cancelled = true;
      lenis?.destroy();
    };
  }, [ref]);
}
