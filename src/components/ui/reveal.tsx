import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const reduced = web && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.7,.2,1)';

/** True once the element has entered the viewport (web: IntersectionObserver; native: on mount). */
function useInView(ref: React.RefObject<unknown>, onEnter?: (el: Element) => void) {
  const [seen, setSeen] = useState(!web || !!reduced);
  useEffect(() => {
    if (seen || !web) return;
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
  }, [ref, seen]);
  return seen;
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
  const seen = useInView(ref, (el) => {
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
    opacity: seen ? 1 : 0,
    transform: [{ translateY: seen ? 0 : distance }, { scale: seen ? 1 : 0.965 }],
    transitionProperty: 'opacity, transform',
    transitionDuration: '900ms, 1000ms',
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
  const seen = useInView(ref);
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
                opacity: seen ? 1 : 0,
                transform: [{ translateY: seen ? 0 : '0.55em' }, { rotate: seen ? '0deg' : '2deg' }],
                filter: seen ? 'blur(0px)' : 'blur(6px)',
                transitionProperty: 'opacity, transform, filter',
                transitionDuration: '800ms',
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
