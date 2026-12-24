import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const reduced = web && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.7,.2,1)';

/**
 * When to play the reveal:
 * - opening a page (nav bar, link, card, router.push/replace) → its elements arrive one by one,
 *   every time, also for tab screens that stay mounted;
 * - going BACK (Retour, swipe, browser back = popstate) → the page is shown as it was, no replay.
 * Web: history.pushState / replaceState / popstate are observed once; each Reveal remembers the
 * path it belongs to and replays when a forward navigation lands on that path.
 */
const shown = new Set<string>();
let marking = false;
let lastWasBack = false;
const NAV_EVENT = 'vitola:reveal-nav';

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
    if (!back) shown.delete(path);
    window.dispatchEvent(new CustomEvent(NAV_EVENT, { detail: { path, back } }));
  };
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m].bind(history);
    history[m] = ((...args: Parameters<History['pushState']>) => {
      orig(...args);
      emit(false);
    }) as History['pushState'];
  }
  window.addEventListener('popstate', () => emit(true));
}

function freshPage() {
  if (!web) return true;
  const path = window.location.pathname;
  if (shown.has(path) && lastWasBack) return false;
  if (!marking) {
    marking = true;
    setTimeout(() => {
      shown.add(window.location.pathname);
      marking = false;
    }, 0);
  }
  return true;
}

/**
 * True once the element has entered the viewport (web: IntersectionObserver; native: on mount).
 * `instant` is true for the one frame where a replay hides the element without a fade-out.
 */
function useInView(ref: React.RefObject<unknown>, onEnter?: (el: Element) => void) {
  const [seen, setSeen] = useState(() => !web || !!reduced || !freshPage());
  const [instant, setInstant] = useState(false);

  // Forward navigation back onto this (still mounted) page → play it again.
  useEffect(() => {
    if (!web || reduced) return;
    const onNav = (e: Event) => {
      const { back } = (e as CustomEvent<{ path: string; back: boolean }>).detail;
      if (back) return;
      // Wait one frame for the destination screen to be displayed, then replay only what is
      // actually shown (preloaded / hidden tab screens are display:none → no client rects).
      requestAnimationFrame(() => {
        const el = ref.current as Element | null;
        if (!el || el.getClientRects().length === 0) return;
        setInstant(true);
        setSeen(false);
        requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false)));
      });
    };
    window.addEventListener(NAV_EVENT, onNav);
    return () => window.removeEventListener(NAV_EVENT, onNav);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (seen || instant || !web) return;
    const el = ref.current as Element | null;
    if (!el || typeof IntersectionObserver === 'undefined') return setSeen(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onEnter?.(el);
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, seen, instant]);
  return { seen, instant };
}

/**
 * Scroll reveal: children fade, rise and settle into place the first time they enter the screen.
 * - `index` staggers siblings (90 ms each, capped at 8).
 * - `auto` (cards in grids / rails): the delay comes from the element's horizontal position when it
 *   enters, so a row of cards arrives left → right, one after another, however it is laid out.
 * Web uses CSS transitions (GPU, no JS per frame); native plays an Animated entrance on mount.
 */
export function Reveal({
  children,
  index = 0,
  style,
  distance = 30,
  auto = false,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
  distance?: number;
  auto?: boolean;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [autoDelay, setAutoDelay] = useState(0);
  const { seen, instant } = useInView(ref, (el) => {
    if (!auto) return;
    const r = el.getBoundingClientRect();
    const col = Math.max(0, Math.round((r.left / Math.max(1, window.innerWidth)) * 5));
    setAutoDelay(Math.min(col, 6) * 95);
  });
  const delay = auto ? autoDelay : Math.min(index, 8) * 90;

  // Native: simple entrance.
  const a = useRef(new Animated.Value(web ? 1 : 0)).current;
  useEffect(() => {
    if (web) return;
    Animated.timing(a, { toValue: 1, duration: 620, delay: auto ? 0 : delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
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
    transform: [{ translateY: seen ? 0 : distance }, { scale: seen ? 1 : 0.965 }],
    transitionProperty: 'opacity, transform',
    transitionDuration: instant ? '0ms' : '900ms, 1000ms',
    transitionTimingFunction: EASE,
    transitionDelay: `${delay}ms`,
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
export function RevealText({ children, style, numberOfLines }: { children: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const ref = useRef<ComponentRef<typeof Text>>(null);
  const { seen, instant } = useInView(ref);
  if (!web || reduced)
    return (
      <Reveal distance={10}>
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
                filter: seen ? 'blur(0px)' : 'blur(6px)',
                transitionProperty: 'opacity, transform, filter',
                transitionDuration: instant ? '0ms' : '800ms',
                transitionTimingFunction: EASE,
                transitionDelay: `${Math.min(k, 10) * 85}ms`,
              } as unknown as TextStyle
            }>
            {w}
          </Text>
        );
      })}
    </Text>
  );
}
