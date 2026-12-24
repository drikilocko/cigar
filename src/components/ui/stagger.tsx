/**
 * Stagger — the elements of a pop-up / step arrive one after another.
 *
 *   <Stagger key={step} dir={dir}> … </Stagger>
 *
 * Each direct child fades in and slides (up when dir = 0, from the right when going forward
 * dir = 1, from the left when going back dir = -1), 45 ms apart. Change the `key` to replay it
 * (e.g. on « Suivant »). Web: pure CSS keyframes (compositor, no JS per frame); native:
 * Animated on the native driver. Reduced motion: no animation.
 */
import { Children, isValidElement, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { cascade, markOwn } from './cascade';

const web = Platform.OS === 'web';
const reduced = web && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const GAP_MS = 45;
const MAX_STAGGER = 9;

const kf = (dx: number, dy: number) => [
  { '0%': { opacity: 0, transform: [{ translateX: dx }, { translateY: dy }, { scale: 0.985 }] }, '100%': { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] } },
];

function Item({ children, index, dir, style }: { children: ReactNode; index: number; dir: number; style?: StyleProp<ViewStyle> }) {
  const dx = dir * 28;
  const dy = dir === 0 ? 14 : 0;
  const delay = Math.min(index, MAX_STAGGER) * GAP_MS;
  const a = useRef(new Animated.Value(web || reduced ? 1 : 0)).current;
  const ref = useRef<ComponentRef<typeof View>>(null);
  // Web: the item's own texts / rows / chips follow it, a few tens of ms apart.
  useEffect(() => {
    if (!web || reduced) return;
    markOwn(ref.current, 'stagger');
    cascade(ref.current as unknown as Element, delay + 70, 8, false);
  }, [delay]);
  useEffect(() => {
    if (web || reduced) return;
    Animated.timing(a, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay]);
  if (reduced) return <View style={style}>{children}</View>;
  if (web)
    return (
      <View
        ref={ref}
        style={[
          style,
          {
            animationKeyframes: kf(dx, dy),
            animationDuration: '420ms',
            animationTimingFunction: EASE,
            animationDelay: `${delay}ms`,
            animationFillMode: 'both',
          } as unknown as ViewStyle,
        ]}>
        {children}
      </View>
    );
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: a,
          transform: [
            { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
            { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
          ],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

export function Stagger({
  children,
  dir = 0,
  style,
  itemStyle,
  offset = 0,
}: {
  children: ReactNode;
  /** 0 = rise (opening), 1 = forward (Suivant), -1 = back (Précédent). */
  dir?: number;
  style?: StyleProp<ViewStyle>;
  itemStyle?: StyleProp<ViewStyle>;
  /** Start later in the sequence (e.g. after a header that is already animating). */
  offset?: number;
}) {
  let i = offset;
  const items = Children.toArray(children).map((c) =>
    isValidElement(c) ? (
      <Item key={c.key ?? i} index={i++} dir={dir} style={itemStyle}>
        {c}
      </Item>
    ) : (
      c
    ),
  );
  return style ? <View style={style}>{items}</View> : <>{items}</>;
}

/**
 * Re-render an existing container element (e.g. `<View style={…}>…</View>` returned by a step)
 * as a Stagger with the same style, so its children cascade in without touching its markup.
 */
export function StaggerElement({ element, dir = 0, offset = 0 }: { element: ReactNode; dir?: number; offset?: number }) {
  if (!isValidElement(element)) return <>{element}</>;
  const props = element.props as { style?: StyleProp<ViewStyle>; children?: ReactNode };
  return (
    <Stagger style={props.style ?? {}} dir={dir} offset={offset}>
      {props.children}
    </Stagger>
  );
}
