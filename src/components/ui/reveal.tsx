import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { useTranslated } from '@/i18n/auto-text';

import { slideRemaining } from '@/lib/page-transition';
import { cascade, markOwn } from './cascade';

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const reduced = web && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.7,.2,1)';
// Perf: the per-word blur of RevealText is a filter repaint on every frame of the reveal —
// fine on desktop GPUs, janky on phones (Safari iOS especially). Touch screens skip it.
const wordBlur = web && !!window.matchMedia?.('(pointer: fine)').matches;

/**
 * When to play the reveal:
 * - opening a page (nav bar, link, card, router.push/replace) → its elements arrive one by one
 *   the first time that path is opened, including tab screens that stay mounted;
 * - going BACK (Retour, swipe, browser back = popstate) → the page is shown as it was, no replay.
 * Web: history.pushState / replaceState / popstate track first visits so mounted screens do not
 * flash out and replay when users revisit them.
 */
const shown = new Set<string>();
let marking = false;
let lastWasBack = false;
/** When the current page was opened: blocks reached later (by scrolling) skip their index delay. */
let epoch = Date.now();
const LATE_MS = 900;

/**
 * Pages not built with <Screen> (forms, pickers, onboarding, 404…) have no <Reveal>: when such a
 * page opens, its own pieces cascade in (web). Found from the middle of the screen: the nearest
 * scrolling container's content, else the full-height page root. Runs from a MutationObserver
 * callback (before paint) so nothing flashes before it starts.
 */
function pageRoot(): HTMLElement | null {
  let el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.42) as HTMLElement | null;
  if (!el || el.closest('[aria-modal="true"]')) return null;
  let full: HTMLElement | null = null;
  for (; el && el !== document.body && el.id !== 'root'; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.clientHeight > 200 && el.firstElementChild) return el.firstElementChild as HTMLElement;
    if (!full && el.childElementCount >= 2 && el.getBoundingClientRect().height >= window.innerHeight * 0.85) full = el;
  }
  return full;
}
let stale: Element | null = null;
let observer: MutationObserver | null = null;
function armPageFallback() {
  if (reduced || typeof MutationObserver === 'undefined') return;
  observer?.disconnect();
  const until = Date.now() + 1500;
  const check = () => {
    // A page slide carries the page whole: nothing cascades in once it has landed.
    if (Date.now() > until || slideRemaining() > 0) return observer?.disconnect();
    const root = pageRoot();
    if (!root || root === stale) return;
    observer?.disconnect();
    // A <Screen> page: its blocks (direct children) reveal themselves. Titles inside a form
    // (RevealText) don't count: cascade() skips them and animates the rest.
    if (Array.from(root.children).some((c) => (c as HTMLElement).dataset?.reveal) || root.closest('[data-reveal]')) return;
    cascade(root, 40, 16);
  };
  observer = new MutationObserver(check);
  // childList: the new page is inserted; style/class: a kept-mounted screen is shown.
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  check();
}

if (web) {
  let prev = window.location.pathname;
  // A tap on the nav bar / sidebar / any link can be turned into history.back() by the router
  // (e.g. returning to the first tab). What the user did decides, not the history call: a
  // click within the last 800 ms on anything that isn't a Retour control = opening a page.
  let lastClick = 0;
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.('[role="tab"], [role="button"], [role="link"], a, button');
      const label = `${el?.getAttribute('aria-label') ?? ''} ${el?.textContent ?? ''}`;
      lastClick = el && !/retour|précédent|back/i.test(label) ? Date.now() : 0;
    },
    true,
  );
  const emit = (historyBack: boolean) => {
    const back = historyBack && Date.now() - lastClick > 800;
    const path = window.location.pathname;
    if (path === prev) return;
    prev = path;
    lastWasBack = back;
    if (!back && !shown.has(path)) {
      epoch = Date.now();
      // A page slide is running: it carries the page whole and the fallback would stop at once.
      // Skipping it also skips pageRoot()'s forced layout (~230 ms at 6x CPU) inside the slide's
      // frozen frame, which delayed the start of the animation.
      if (slideRemaining() > 0) {
        observer?.disconnect();
        shown.add(path);
        return;
      }
      stale = pageRoot();
      armPageFallback();
    }
    if (!back) shown.add(path);
  };
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m].bind(history);
    history[m] = ((...args: Parameters<History['pushState']>) => {
      orig(...args);
      emit(false);
    }) as History['pushState'];
  }
  window.addEventListener('popstate', () => emit(true));
  // First load (also a deep link straight onto a page without <Screen>).
  if (!reduced) setTimeout(armPageFallback, 0);
}

let holdUntil = 0;
/**
 * The next blocks to mount (for `ms`) appear in place, no entrance: an in-page swap such as the
 * Cigares « Ma cave / Explorer » switch remounts the whole Screen, and re-revealing it would
 * blank the page then fade the header and content in again under the user's finger.
 */
export function holdReveals(ms = 700) {
  holdUntil = Date.now() + ms;
}

function freshPage() {
  if (!web) return true;
  if (Date.now() < holdUntil) return false;
  const path = window.location.pathname;
  if (shown.has(path) && lastWasBack) return false;
  if (!marking) {
    marking = true;
    setTimeout(() => {
      shown.add(path);
      marking = false;
    }, 0);
  }
  return true;
}

/**
 * True once the element has entered the viewport (web: IntersectionObserver; native: on mount).
 */
function useInView(ref: React.RefObject<unknown>, onEnter?: (el: Element) => void) {
  // Mounted inside a page slide: already in place (the slide is the entrance).
  const [seen, setSeen] = useState(() => !web || !!reduced || !freshPage() || slideRemaining() > 0);
  const [instant, setInstantSeen] = useState(false);

  // Enclosing cascades (pop-ups, page fallback) leave self-animating blocks alone.
  useEffect(() => markOwn(ref.current, 'reveal'), [ref]);

  // A page slide is about to start: if this block is on screen, it is simply there.
  useEffect(() => {
    if (seen || !web) return;
    const onSlide = () => {
      const el = ref.current as Element | null;
      if (!el || !el.getClientRects().length) return;
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        setInstantSeen(true);
        setSeen(true);
      }
    };
    window.addEventListener('vitola:slide-in', onSlide);
    return () => window.removeEventListener('vitola:slide-in', onSlide);
  }, [ref, seen]);

  useEffect(() => {
    if (seen || !web) return;
    const el = ref.current as Element | null;
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          if (slideRemaining() > 0) setInstantSeen(true);
          onEnter?.(el);
          setSeen(true);
          io.disconnect();
        }
      },
      // No negative bottom margin: a block pinned to the bottom of a page that doesn't scroll
      // (e.g. the « Continuer » button of the first-launch language step) must still appear.
      { rootMargin: '0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, seen]);
  return { seen, instant };
}

/**
 * Scroll reveal: the block fades, rises and settles into place the first time it enters the
 * screen, then its inner pieces (header, rows, chips, a card's texts) follow one after another.
 * - `index` staggers siblings (70 ms each, capped at 6) while the page is opening; a block
 *   reached later by scrolling starts at once.
 * - `auto` (cards in grids / rails): the delay comes from the element's horizontal position when it
 *   enters, so a row of cards arrives left → right, one after another, however it is laid out.
 * - `cascade={false}`: the block moves as one piece.
 * Web: CSS transitions + Web Animations (compositor, no JS per frame); native: Animated on mount.
 */
export function Reveal({
  children,
  index = 0,
  style,
  distance = 24,
  auto = false,
  cascade: inner = true,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
  distance?: number;
  auto?: boolean;
  cascade?: boolean;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [delay, setDelay] = useState(() => (auto ? 0 : Math.min(index, 6) * 70));
  const [instant, setInstant] = useState(false);
  const { seen, instant: enteredInSlide } = useInView(ref, (el) => {
    let d: number;
    if (auto) {
      const r = el.getBoundingClientRect();
      const col = Math.max(0, Math.round((r.left / Math.max(1, window.innerWidth)) * 5));
      d = Math.min(col, 6) * 80;
    } else d = Date.now() - epoch > LATE_MS ? 0 : Math.min(index, 6) * 70;
    // Arriving inside a page slide: the slide IS the entrance. Show the block as it is,
    // otherwise the page lands, then its content flickers in again (« ça s'actualise »).
    if (slideRemaining() > 0) {
      setInstant(true);
      return;
    }
    setDelay(d);
    if (inner) cascade(el, d + 110);
  });

  // Native: simple entrance.
  const a = useRef(new Animated.Value(web ? 1 : 0)).current;
  useEffect(() => {
    if (web) return;
    Animated.timing(a, { toValue: 1, duration: 560, delay: auto ? 0 : delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay, auto]);

  if (!web)
    return (
      <Animated.View
        style={[
          style,
          {
            opacity: a,
            transform: [
              { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
              { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
            ],
          },
        ]}>
        {children}
      </Animated.View>
    );
  const anim = {
    opacity: seen ? 1 : 0.01,
    transform: [{ translateY: seen ? 0 : distance }, { scale: seen ? 1 : 0.97 }],
    transitionProperty: 'opacity, transform',
    transitionDuration: '640ms, 760ms',
    transitionTimingFunction: EASE,
    transitionDelay: `${delay}ms`,
    ...(instant || enteredInSlide ? { transitionDuration: '0ms', transitionDelay: '0ms' } : null),
  } as unknown as ViewStyle;
  return (
    <View ref={ref} style={[style, !reduced && anim]}>
      {children}
    </View>
  );
}

/**
 * Title reveal: words rise out of a mask one after another (web). Native: same as Reveal.
 * Pass the text as a string child.
 */
export function RevealText({ children: source, style, numberOfLines }: { children: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const children = useTranslated(source); // i18n: translate the whole title before splitting it into words
  const ref = useRef<ComponentRef<typeof Text>>(null);
  const { seen, instant: textInstant } = useInView(ref);
  if (!web || reduced)
    return (
      <Reveal distance={10} cascade={false}>
        <Text style={style} numberOfLines={numberOfLines}>
          {children}
        </Text>
      </Reveal>
    );
  const words = children.split(/(\s+)/);
  let n = 0;
  return (
    <Text ref={ref} style={style} numberOfLines={numberOfLines} accessibilityLabel={children}>
      {words.map((w, i) => {
        if (/^\s+$/.test(w)) return w;
        const k = n++;
        return (
          <Text
            key={i}
            aria-hidden
            style={
              {
                display: 'inline-block',
                opacity: seen ? 1 : 0.01,
                transform: [{ translateY: seen ? 0 : '0.55em' }, { rotate: seen ? '0deg' : '2deg' }],
                ...(wordBlur ? { filter: seen ? 'none' : 'blur(6px)' } : null),
                transitionProperty: wordBlur ? 'opacity, transform, filter' : 'opacity, transform',
                transitionDuration: textInstant ? '0ms' : '700ms',
                transitionTimingFunction: EASE,
                transitionDelay: textInstant ? '0ms' : `${Math.min(k, 8) * 70}ms`,
              } as unknown as TextStyle
            }>
            {w}
          </Text>
        );
      })}
    </Text>
  );
}
