import { useEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

type ScrollHost = { getScrollableNode?: () => unknown } | HTMLElement | null;

/**
 * Inertial smooth scrolling for a ScrollView — desktop web only (mouse wheel / trackpad).
 *
 * A small Lenis-style engine written for react-native-web's ScrollView node (Lenis itself
 * swallowed the wheel on that node: 0 px moved). Each wheel tick moves a target; every frame
 * the real scrollTop eases toward it (exponential lerp), which gives the long, soft glide.
 * - only `scrollTop` is written (compositor-friendly), one rAF loop that stops when settled;
 * - touch devices keep native scrolling (already inertial on iOS/Android);
 * - pinch-zoom (ctrl+wheel), horizontal gestures, inner scrollers, inputs and dialogs are
 *   left to the browser; any element can opt out with `data-lenis-prevent`;
 * - programmatic / keyboard / scrollbar scrolling resyncs the target, so nothing fights.
 */
const LERP = 0.1; // per 60 Hz frame; frame-rate independent below
const WHEEL_MULT = 1;

function scrollsItself(el: Element | null, stop: Element, dy: number): boolean {
  for (let n = el; n && n !== stop; n = n.parentElement) {
    if (n.closest('[data-lenis-prevent], textarea, input, select, [role="dialog"]')) return true;
    const st = getComputedStyle(n);
    if (/auto|scroll/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) {
      const canDown = n.scrollTop + n.clientHeight < n.scrollHeight - 1;
      const canUp = n.scrollTop > 0;
      if ((dy > 0 && canDown) || (dy < 0 && canUp)) return true;
    }
  }
  return false;
}

export function useSmoothScroll(ref: RefObject<ScrollHost | unknown>) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = ref.current as ScrollHost;
    const node = (host && typeof (host as { getScrollableNode?: () => unknown }).getScrollableNode === 'function'
      ? (host as { getScrollableNode: () => unknown }).getScrollableNode()
      : host) as HTMLElement | null;
    if (!node || !(node instanceof HTMLElement)) return;

    let target = node.scrollTop;
    let current = node.scrollTop;
    let raf = 0;
    let last = 0;
    let writing = false;
    let gTarget: EventTarget | null = null;
    let gDir = 0;
    let gTime = -1e9;
    let gSelf = false;
    let max = -1;

    // scrollHeight forces a layout: read it once per glide, not on every wheel tick.
    const limit = () => (max >= 0 ? max : (max = Math.max(0, node.scrollHeight - node.clientHeight)));
    const tick = (t: number) => {
      const dt = last ? Math.min(64, t - last) : 16.7;
      last = t;
      const k = 1 - Math.pow(1 - LERP, dt / 16.7);
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.5) current = target;
      writing = true;
      node.scrollTop = current;
      if (current !== target) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        last = 0;
        max = -1;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // horizontal rails / trackpad swipes
      const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * node.clientHeight : e.deltaY;
      // The inner-scroller test reads styles / sizes up the tree: once per gesture, not per wheel
      // event (a trackpad fires ~60 events / s, each forcing a style + layout pass).
      const now = e.timeStamp;
      if (e.target !== gTarget || Math.sign(dy) !== gDir || now - gTime > 180) {
        gTarget = e.target;
        gDir = Math.sign(dy);
        gSelf = scrollsItself(e.target as Element, node, dy);
      }
      gTime = now;
      if (gSelf) return;
      e.preventDefault();
      if (!raf) {
        current = target = node.scrollTop;
        max = -1;
      }
      target = Math.max(0, Math.min(limit(), target + dy * WHEEL_MULT));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    // Keyboard, scrollbar, scrollTo(), sticky jumps: follow the real position.
    const onScroll = () => {
      if (writing) {
        writing = false;
        return;
      }
      if (!raf) {
        current = target = node.scrollTop;
        max = -1;
      }
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('scroll', onScroll);
    };
  }, [ref]);
}
