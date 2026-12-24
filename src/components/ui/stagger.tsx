/**
 * Stagger — the content of a pop-up step.
 *
 *   <Stagger key={step} dir={dir}> … </Stagger>
 *
 * Opening (dir = 0): NO animation of its own — the content rides with the sheet as one block
 * (a sheet that slides up while its rows also fade in late reads as a double, jerky motion).
 * Step change (dir = 1 « Suivant », -1 « Retour »): the direct children slide in from the
 * right / left in one short, fluid motion (220 ms, 25 ms apart, max 4 offsets). Change the `key`
 * to replay it. Web: pure CSS keyframes (compositor); native: Animated on the native driver.
 * The item is marked `data-stagger` so no enclosing cascade animates its pieces a second time.
 */
import { Children, isValidElement, useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { markOwn } from './cascade';

const web = Platform.OS === 'web';
const reduced = web && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.22,1,.36,1)';
const GAP_MS = 25;
const MAX_STAGGER = 4;
const DURATION = 220;

const kf = (dx: number) =>
  ({
    // String transforms: react-native-web drops transform arrays inside keyframes.
    animationKeyframes: [{ '0%': { opacity: 0, transform: `translateX(${dx}px)` }, '100%': { opacity: 1, transform: 'translateX(0px)' } }],
    animationDuration: `${DURATION}ms`,
    animationTimingFunction: EASE,
    animationFillMode: 'both',
  }) as unknown as ViewStyle;
// Compiled styles: react-native-web ignores `animationKeyframes` in inline styles.
const KF = StyleSheet.create({ fwd: kf(22), back: kf(-22) });

function Item({ children, index, dir, style }: { children: ReactNode; index: number; dir: number; style?: StyleProp<ViewStyle> }) {
  const still = reduced || dir === 0;
  const delay = Math.min(index, MAX_STAGGER) * GAP_MS;
  const a = useRef(new Animated.Value(web || still ? 1 : 0)).current;
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (web) markOwn(ref.current, 'stagger');
    if (web || still) return;
    Animated.timing(a, { toValue: 1, duration: DURATION, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay, still]);
  if (still) return <View ref={ref} style={style}>{children}</View>;
  if (web)
    return (
      <View
        ref={ref}
        style={[style, dir > 0 ? KF.fwd : KF.back, delay ? ({ animationDelay: `${delay}ms` } as unknown as ViewStyle) : null]}>
        {children}
      </View>
    );
  const dx = (dir > 0 ? 1 : -1) * 22;
  return (
    <Animated.View
      style={[style, { opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) }] }]}>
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
