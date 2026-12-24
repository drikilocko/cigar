/**
 * Platform-wide press feedback.
 *
 * Every `Pressable` imported from 'react-native' inside src/ is this component (Metro
 * redirects the import to src/lib/rn.ts — see metro.config.js), so EVERY tappable element
 * of the app — buttons, cards, chips, rows, icons, tiles — gets the same physical response,
 * including ones written later, with no per-screen code:
 *
 *   press in  → spring down to 0.97 (small elements: 0.92) + slight dim
 *   press out → spring back with a little overshoot
 *
 * Runs on the native driver (UI thread). Opt out per element with `pressFx={false}`, or
 * tune it with `pressScale`. Elements that already animate their own transform on press
 * (style function returning a transform) are left alone, so nothing animates twice.
 * Disabled elements and reduced-motion users get no animation.
 */
import { forwardRef, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable as RNPressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';

const web = Platform.OS === 'web';
let reduceMotion = web && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => (reduceMotion = reduceMotion || v))
  .catch(() => {});

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

export type FxPressableProps = PressableProps & {
  /** false = no press animation for this element. */
  pressFx?: boolean;
  /** Scale while pressed (default: 0.97, or 0.92 for elements ≤ 56 px). */
  pressScale?: number;
};

type StyleArg = PressableProps['style'];

function resolve(style: StyleArg, state: PressableStateCallbackType): StyleProp<ViewStyle> {
  return typeof style === 'function' ? style(state) : style;
}
const hasOwnTransform = (st: StyleProp<ViewStyle>) => !!(StyleSheet.flatten(st) as ViewStyle | undefined)?.transform;

/** Web: CSS transition (no JS per frame) — quick press-in, springy release (overshoot curve). */
const WebPressable = forwardRef<View, FxPressableProps>(function WebPressable(
  { pressFx = true, pressScale, style, onPressIn, disabled, ...rest },
  ref,
) {
  const small = useRef(false);
  const enabled = pressFx && !disabled && !reduceMotion;
  return (
    <RNPressable
      ref={ref as never}
      {...rest}
      disabled={disabled}
      // Size read once at press time (not an onLayout per pressable: hundreds of observed nodes
      // re-measured on every list mount / resize).
      onPressIn={(e) => {
        const el = e.currentTarget as unknown as HTMLElement | null;
        if (el?.getBoundingClientRect) {
          const r = el.getBoundingClientRect();
          small.current = Math.max(r.width, r.height) <= 56;
        }
        onPressIn?.(e);
      }}
      style={(state) => {
        const own = resolve(style, state);
        if (!enabled || hasOwnTransform(own)) return own;
        const s = pressScale ?? (small.current ? 0.92 : 0.97);
        return [
          own,
          {
            transform: [{ scale: state.pressed ? s : 1 }],
            transitionProperty: 'transform, opacity, background-color, border-color',
            transitionDuration: state.pressed ? '110ms' : '380ms',
            transitionTimingFunction: state.pressed ? 'cubic-bezier(.3,.7,.4,1)' : 'cubic-bezier(.34,1.56,.64,1)',
          } as unknown as ViewStyle,
        ];
      }}
    />
  );
});

/** Native: spring on the UI thread (native driver). */
const NativePressable = forwardRef<View, FxPressableProps>(function NativePressable(
  { pressFx = true, pressScale, style, onPressIn, onPressOut, onLayout, disabled, ...rest },
  ref,
) {
  const scale = useRef(new Animated.Value(1)).current;
  const small = useRef(false);
  const [pressed, setPressed] = useState(false);
  const enabled = pressFx && !disabled;
  const springTo = (to: number, down: boolean) => {
    if (reduceMotion) return;
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: down ? 40 : 18, bounciness: down ? 0 : 9 }).start();
  };
  // Resolve the caller's style function ourselves (native state = { pressed }), so the
  // animated transform is a plain style the Animated component can drive.
  const own = resolve(style, { pressed } as PressableStateCallbackType);
  const animate = enabled && !hasOwnTransform(own);
  return (
    <AnimatedPressable
      ref={ref as never}
      {...rest}
      disabled={disabled}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        small.current = Math.max(width, height) <= 56;
        onLayout?.(e);
      }}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true);
        if (animate) springTo(pressScale ?? (small.current ? 0.92 : 0.97), true);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false);
        if (animate) springTo(1, false);
        onPressOut?.(e);
      }}
      style={animate ? [own, { transform: [{ scale }] }] : own}
    />
  );
});

export const Pressable = web ? WebPressable : NativePressable;
