import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { swipeMorphBack } from '@/lib/hero-morph';

/** Tab roots: nothing to go back to. */
const ROOTS = new Set(['/', '/cigares', '/discover', '/cellar', '/journal', '/onboarding']);

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Is `el` (or a parent) a horizontal scroller / control that owns horizontal drags? */
function ownsHorizontalDrag(el: Element | null): boolean {
  for (let n = el as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
    const tag = n.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || n.getAttribute('role') === 'slider') return true;
    // Inside a pop-up (sheet, dialog): its own gestures (drag & drop, sliders…) never mean « back ».
    if (n.getAttribute('aria-modal') === 'true' || n.getAttribute('role') === 'dialog') return true;
    if (n.scrollWidth > n.clientWidth + 4) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}

/**
 * Web / PWA "swipe right to go back", touch only (native iOS and Android already have it
 * through the stack and the system back gesture). The page slides with the finger; past
 * the threshold, releasing slides it out and goes back. Starts anywhere on the page
 * except on carousels, sliders and fields. In Safari (not installed), the first 24 px are
 * left to Safari's own edge swipe so the page never goes back twice.
 */
export function useSwipeBack() {
  const pathname = usePathname();
  const path = useRef(pathname);
  path.current = pathname;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const ua = navigator.userAgent;
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    const minX = /iP(hone|ad|od)/.test(ua) && !standalone ? 24 : 0;
    const THRESHOLD = 90;

    // The page itself follows the finger (no button / arrow), like an iPhone back swipe.
    const page = () => (document.getElementById('root') ?? document.body.firstElementChild) as HTMLElement | null;
    const setPage = (x: number, ms = 0) => {
      const el = page();
      if (!el) return;
      el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.8,.2,1), box-shadow ${ms}ms` : 'none';
      el.style.transform = x ? `translate3d(${x}px,0,0)` : '';
      el.style.boxShadow = x ? '-14px 0 40px rgba(0,0,0,.5)' : '';
      el.style.willChange = x ? 'transform' : '';
    };
    document.documentElement.style.backgroundColor = '#070504';

    let sx = 0;
    let sy = 0;
    let active = false;
    let decided = false;
    let dx = 0;

    const reset = () => {
      if (decided) setPage(0, 220);
      active = false;
      decided = false;
      dx = 0;
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || ROOTS.has(path.current)) return;
      const t = e.touches[0];
      if (t.clientX < minX || ownsHorizontalDrag(e.target as Element)) return;
      sx = t.clientX;
      sy = t.clientY;
      active = true;
      decided = false;
      dx = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!active) return;
      const t = e.touches[0];
      const mx = t.clientX - sx;
      const my = t.clientY - sy;
      if (!decided) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        // Horizontal, rightwards, clearly more than vertical → ours; anything else → let it scroll.
        if (mx > 0 && mx > Math.abs(my) * 1.6) {
          decided = true;
        } else {
          active = false;
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      dx = mx;
      setPage(dx);
    };
    const onEnd = () => {
      if (!active) return;
      const go = decided && dx >= THRESHOLD;
      if (!go) return reset();
      const moved = dx;
      active = false;
      decided = false;
      dx = 0;
      navigator.vibrate?.(8);
      // Page opened from a card: snap the page back and let the hero shrink into the card.
      setPage(0);
      if (swipeMorphBack(moved, goBack)) return;
      setPage(moved);
      setPage(window.innerWidth, 180);
      setTimeout(() => {
        // Bug fixed: we used to snap #root back after 2 frames, but the previous page takes
        // ~200–270 ms to render → the OLD page flashed back on screen, then got replaced.
        // Now the page stays off-screen until the URL has changed AND the new page has painted,
        // then it glides in from the left (iOS parallax) — one continuous movement.
        const from = location.pathname;
        goBack();
        const t0 = performance.now();
        const wait = () => {
          if (location.pathname === from && performance.now() - t0 < 900) return requestAnimationFrame(wait);
          // One gesture = one movement: the previous page simply appears (short fade),
          // no second slide that would look like the animation starting over.
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const el = page();
              if (!el) return;
              el.style.opacity = '0';
              setPage(0);
              requestAnimationFrame(() => {
                el.style.transition = 'opacity 160ms ease-out';
                el.style.opacity = '';
                setTimeout(() => (el.style.transition = ''), 200);
              });
            }),
          );
        };
        requestAnimationFrame(wait);
      }, 170);
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', reset);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', reset);
      setPage(0);
    };
  }, []);
}
