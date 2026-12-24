import { router } from 'expo-router';
import { goBackOrParent, hasRealBack } from '@/lib/nav-back';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { isMorphing, swipeMorphBack } from '@/lib/hero-morph';

/** Tab roots: nothing to go back to. */
const ROOTS = new Set(['/', '/cigares', '/discover', '/cellar', '/journal', '/onboarding']);
/** A transform that moves nothing: page-transition skips its View Transition while #root has one. */
const HOLD = 'translate3d(0,0,0)';
const EASE = 'cubic-bezier(.2,.8,.2,1)';

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined';

function goBack() {
  goBackOrParent();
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
      // A carousel already on its first item has nothing to show on the left: a rightward
      // swipe there means « back » (iOS behaviour), leftward drags still scroll it.
      if ((ox === 'auto' || ox === 'scroll') && n.scrollLeft > 1) return true;
    }
  }
  return false;
}

/**
 * The stack screen being swiped (`cur`) and the one under it (`prev`): stacked screens stay
 * mounted as siblings with the same classes, the hidden ones with an inline display:none.
 */
function stackPair(from: Element | null) {
  for (let n = from as HTMLElement | null; n && n.id !== 'root' && n !== document.body; n = n.parentElement) {
    const p = n.previousElementSibling as HTMLElement | null;
    if (p && p.style.display === 'none' && p.className && p.className === n.className) return { cur: n, prev: p };
  }
  return null;
}

const root = () => (document.getElementById('root') ?? document.body.firstElementChild) as HTMLElement | null;
let holdTimer: ReturnType<typeof setTimeout> | undefined;
/** Keeps page-transition away from #root for `ms` (a back already animated by hand / by the browser). */
function holdRoot(ms: number) {
  const r = root();
  if (!r) return;
  if (!r.style.transform) r.style.transform = HOLD;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => {
    if (r.style.transform === HOLD || r.style.transform === 'translate3d(0px, 0px, 0px)') r.style.transform = '';
  }, ms);
}

// Browser back gestures (iOS Safari edge swipe, Chrome/Android back gesture) already animate the
// page: the popstate they fire must not get a second slide (that was the "it plays again").
let touching = false;
let touchEndAt = 0;
let appGoAt = 0;
if (web) {
  for (const m of ['back', 'go'] as const) {
    const orig = history[m].bind(history) as (n?: number) => void;
    (history as unknown as Record<string, (n?: number) => void>)[m] = (n?: number) => {
      appGoAt = performance.now();
      orig(n);
    };
  }
  // Capture on window: runs before Expo Router's own popstate handler (which starts the slide).
  window.addEventListener(
    'popstate',
    (e) => {
      const ua = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
      const now = performance.now();
      const gesture = !(now - appGoAt < 500) && (touching || now - touchEndAt < 900);
      if (ua || gesture) holdRoot(700);
    },
    { capture: true },
  );
  const down = () => (touching = true);
  const up = () => {
    touching = false;
    touchEndAt = performance.now();
  };
  window.addEventListener('touchstart', down, { passive: true, capture: true });
  window.addEventListener('touchend', up, { passive: true, capture: true });
  window.addEventListener('touchcancel', up, { passive: true, capture: true });
}

/**
 * Web / PWA "swipe right to go back", touch only (native iOS and Android already have it
 * through the stack and the system back gesture). Like an iPhone: the page follows the finger
 * (transform only, once per frame) and the previous page is shown under it (the real stacked
 * screen, dimmed); released past 90 px (or flicked) the page slides out, then the app goes back —
 * the previous page is already in place, so nothing else moves (no second slide, no fade, no
 * View Transition: #root keeps a no-op transform until the navigation has settled). Released
 * before → springs back. Page opened from a card: the hero shrinks back into it instead.
 * Starts anywhere on the page except on carousels, sliders, fields and pop-ups. In Safari (not
 * installed), the first 24 px are left to Safari's own edge swipe.
 */
export function useSwipeBack() {
  useEffect(() => {
    if (!web) return;
    const ua = navigator.userAgent;
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
    const minX = /iP(hone|ad|od)/.test(ua) && !standalone ? 24 : 0;
    const THRESHOLD = 90;
    document.documentElement.style.backgroundColor = '#070504';

    let sx = 0;
    let sy = 0;
    let active = false;
    let decided = false;
    let busy = false; // release animation / navigation in progress
    let dx = 0;
    let lastX = 0;
    let lastT = 0;
    let vx = 0;
    let frame = 0;
    let target: Element | null = null;
    let startPath = '';
    // What moves: the stack screen (previous one visible under it), or #root as a fallback.
    let cur: HTMLElement | null = null;
    let prev: HTMLElement | null = null;

    const W = () => window.innerWidth;
    const paint = (x: number, ms = 0) => {
      if (!cur) return;
      const tr = ms ? `transform ${ms}ms ${EASE}` : 'none';
      cur.style.transition = tr;
      cur.style.transform = `translate3d(${x}px,0,0)`;
      if (prev) {
        // Previous page in place under it (no parallax: the card→hero morph measures it there),
        // dimmed, brightening as the page leaves.
        const k = Math.min(1, Math.max(0, x / W()));
        prev.style.transition = ms ? `opacity ${ms}ms ${EASE}` : 'none';
        prev.style.opacity = String(0.5 + 0.5 * k);
      }
    };
    const begin = () => {
      const pair = hasRealBack() ? stackPair(target) : null;
      const r = root();
      if (pair) {
        cur = pair.cur;
        prev = pair.prev;
        prev.style.display = 'flex';
        prev.style.willChange = 'transform, opacity';
        prev.style.pointerEvents = 'none';
        if (r && !r.style.transform) r.style.transform = HOLD;
      } else {
        cur = r;
        prev = null;
      }
      if (cur) {
        cur.style.willChange = 'transform';
        cur.style.boxShadow = '-14px 0 40px rgba(0,0,0,.5)';
      }
    };
    /** Removes every inline style we put (`hidePrev`: back to the navigator's display:none). */
    const clear = (hidePrev: boolean) => {
      if (cur) for (const k of ['transition', 'transform', 'boxShadow', 'willChange'] as const) cur.style[k] = '';
      if (prev) {
        for (const k of ['transition', 'transform', 'opacity', 'willChange', 'pointerEvents'] as const) prev.style[k] = '';
        // Never hide it once the app has left the page (a browser back happened meanwhile).
        if (hidePrev && location.pathname === startPath) prev.style.display = 'none';
      }
      cur = prev = null;
    };
    const onEnd = () => {
      cancelAnimationFrame(frame);
      if (!active) return;
      active = false;
      if (!decided) return;
      decided = false;
      const moved = dx;
      if (location.pathname !== startPath) {
        // The browser went back by itself during the drag (its own gesture): just let go.
        clear(false);
        holdRoot(400);
        return;
      }
      const go = moved >= THRESHOLD || (vx > 0.5 && moved > 30);
      if (!go) {
        // Spring back, then hand the screens back to the navigator.
        busy = true;
        paint(0, 240);
        setTimeout(() => {
          const wasRoot = !prev;
          clear(true);
          if (!wasRoot) holdRoot(0);
          busy = false;
        }, 260);
        return;
      }
      navigator.vibrate?.(8);
      // Page opened from a card: the hero shrinks back into the card from where the finger left
      // it. The morph measures the hero at x = 0 and redraws it at `moved` itself; the rest of
      // the swiped page is hidden right away (else it jumped back to x = 0 and faded out).
      const c = cur;
      const p = prev;
      if (c) {
        c.style.transition = 'none';
        c.style.transform = p ? '' : HOLD;
        if (p) c.style.visibility = 'hidden';
      }
      if (p) p.style.display = 'none'; // the navigator's state: the morph forces it back itself
      if (swipeMorphBack(moved, goBack)) {
        busy = true;
        if (p) {
          p.style.transition = `opacity 220ms ${EASE}`;
          p.style.opacity = '';
        }
        const from = location.pathname;
        const t0 = performance.now();
        const done = () => {
          if ((location.pathname === from || isMorphing()) && performance.now() - t0 < 2500) return void requestAnimationFrame(done);
          if (c) c.style.visibility = '';
          clear(false);
          holdRoot(400);
          busy = false;
        };
        requestAnimationFrame(done);
        return;
      }
      if (c) c.style.visibility = '';
      if (p) p.style.display = 'flex';
      paint(moved);
      busy = true;
      const ms = Math.round(Math.min(260, Math.max(140, ((W() - moved) / W()) * 300)));
      void cur?.getBoundingClientRect(); // commit the start position before the transition
      paint(W(), ms);
      holdRoot(ms + 1500);
      setTimeout(() => {
        const from = location.pathname;
        const c = cur;
        const p = prev;
        goBack();
        const t0 = performance.now();
        const settle = () => {
          // Wait for the URL and for the navigator to hide / drop the swiped screen.
          const navigated = location.pathname !== from;
          const swapped = !c || !p || !c.isConnected || c.style.display === 'none';
          if ((!navigated || !swapped) && performance.now() - t0 < 900) return void requestAnimationFrame(settle);
          requestAnimationFrame(() => {
            if (p) {
              // The previous page is already in place: just drop our styles (nothing moves).
              clear(false);
              holdRoot(400);
            } else if (c) {
              // Fallback (no stacked screen found): #root slid out; show the page back (short fade).
              c.style.opacity = '0';
              clear(false);
              c.style.transform = HOLD;
              requestAnimationFrame(() => {
                c.style.transition = 'opacity 160ms ease-out';
                c.style.opacity = '';
                setTimeout(() => (c.style.transition = ''), 200);
                holdRoot(400);
              });
            }
            busy = false;
          });
        };
        requestAnimationFrame(settle);
      }, ms + 10);
    };

    const onStart = (e: TouchEvent) => {
      if (busy || e.touches.length !== 1 || ROOTS.has(location.pathname)) return;
      const t = e.touches[0];
      if (t.clientX < minX || ownsHorizontalDrag(e.target as Element)) return;
      sx = lastX = t.clientX;
      sy = t.clientY;
      lastT = e.timeStamp;
      vx = 0;
      target = e.target as Element;
      startPath = location.pathname;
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
          begin();
          if (!cur) return void (active = false);
        } else {
          active = false;
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      const dt = e.timeStamp - lastT;
      if (dt > 0) vx = 0.7 * ((t.clientX - lastX) / dt) + 0.3 * vx;
      lastX = t.clientX;
      lastT = e.timeStamp;
      dx = Math.max(0, mx);
      // One write per frame, transform only.
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (active && decided) paint(dx);
        });
    };
    const onCancel = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (active && decided) {
        dx = 0;
        vx = 0;
        onEnd();
      }
      active = false;
    };
    const onEndEv = () => {
      frame = 0;
      onEnd();
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEndEv, { passive: true });
    window.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEndEv);
      window.removeEventListener('touchcancel', onCancel);
      cancelAnimationFrame(frame);
      clear(true);
    };
  }, []);
}
