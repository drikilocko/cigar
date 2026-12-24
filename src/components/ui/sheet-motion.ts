/**
 * sheet-motion — the open / close / drag motion shared by every bottom sheet and pop-up.
 *
 * Web: pure CSS keyframes (compositor thread, zero JS per frame, nothing to re-render while it
 * plays) and a drag that writes the CSS `translate` property straight on the DOM node — so the
 * sheet never re-renders while it moves and never animates twice.
 * Native: Animated on the native driver (spring up, accelerating slide down).
 *
 *   const m = useSheetMotion(desktop);
 *   useEffect(() => m.open(), [])            // (re)open
 *   m.close(() => setVisible(false))           // animated close, then callback
 *   <Animated.View style={m.backdrop} />  <Animated.View ref={m.ref} style={[…, m.sheet]} />
 *   PanResponder: onMove → m.dragTo(dy), onRelease → m.release(dy, vy, close)
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

const web = Platform.OS === 'web';
const reduced = web && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** iOS sheet curve: fast start, long soft settle, no overshoot. */
const IN_EASE = 'cubic-bezier(.32,.72,0,1)';
const OUT_EASE = 'cubic-bezier(.4,0,.9,.6)';
export const SHEET_IN_MS = 420;
export const SHEET_OUT_MS = 220;

const kf = (from: object, to: object) => [{ '0%': from, '100%': to }];
// Transforms as CSS strings: react-native-web drops transform ARRAYS inside keyframes (the
// @keyframes came out empty, so sheets popped in/out instead of sliding).
const UP = kf({ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' });
const DOWN = kf({ transform: 'translateY(0%)' }, { transform: 'translateY(100%)' });
const POP_IN = kf({ opacity: 0, transform: 'translateY(18px) scale(0.97)' }, { opacity: 1, transform: 'translateY(0px) scale(1)' });
const POP_OUT = kf({ opacity: 1, transform: 'translateY(0px) scale(1)' }, { opacity: 0, transform: 'translateY(12px) scale(0.98)' });
const FADE_IN = kf({ opacity: 0 }, { opacity: 1 });
const FADE_OUT = kf({ opacity: 1 }, { opacity: 0 });

const css = (keyframes: unknown, ms: number, ease: string) =>
  ({
    animationKeyframes: keyframes,
    animationDuration: `${ms}ms`,
    animationTimingFunction: ease,
    animationFillMode: 'both',
  }) as unknown as ViewStyle;

// Keyframes MUST go through StyleSheet.create: react-native-web drops `animationKeyframes` from
// inline styles (it can only emit @keyframes for compiled styles).
const K = StyleSheet.create({
  up: css(UP, SHEET_IN_MS, IN_EASE),
  down: css(DOWN, SHEET_OUT_MS, OUT_EASE),
  popIn: css(POP_IN, 300, IN_EASE),
  popOut: css(POP_OUT, SHEET_OUT_MS, OUT_EASE),
  fadeIn: css(FADE_IN, 260, 'ease-out'),
  fadeOut: css(FADE_OUT, SHEET_OUT_MS, 'ease-in'),
});

/** Web-only CSS motion styles. */
export function webSheetStyles(closing: boolean, centered: boolean) {
  if (reduced) return { sheet: undefined, backdrop: undefined };
  return {
    sheet: closing ? (centered ? K.popOut : K.down) : centered ? K.popIn : K.up,
    backdrop: closing ? K.fadeOut : K.fadeIn,
  };
}

type El = HTMLElement & { style: CSSStyleDeclaration };

/** Web drag: CSS `translate` composes with the keyframed `transform`, no re-render. */
export function webDragTo(el: El | null, dy: number, animate = false) {
  if (!el?.style) return;
  el.style.transition = animate ? 'translate 280ms cubic-bezier(.2,.8,.2,1)' : 'none';
  el.style.translate = dy ? `0 ${dy}px` : '';
}

export function useSheetMotion(centered: boolean, distance: number) {
  const progress = useRef(new Animated.Value(web ? 1 : 0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const [closing, setClosing] = useState(false);
  const node = useRef<El | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const ref = useCallback((n: unknown) => {
    node.current = n as El | null;
  }, []);

  const open = useCallback(() => {
    clearTimeout(timer.current);
    if (web) {
      setClosing(false);
      webDragTo(node.current, 0);
      return;
    }
    drag.setValue(0);
    progress.setValue(0);
    Animated.spring(progress, { toValue: 1, damping: 22, stiffness: 210, mass: 0.9, overshootClamping: true, useNativeDriver: true }).start();
  }, [drag, progress]);

  const close = useCallback(
    (then?: () => void) => {
      if (web) {
        if (reduced) return then?.();
        setClosing(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          webDragTo(node.current, 0);
          then?.();
        }, SHEET_OUT_MS);
        return;
      }
      Animated.timing(progress, { toValue: 0, duration: SHEET_OUT_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
        drag.setValue(0);
        then?.();
      });
    },
    [drag, progress],
  );

  const dragTo = useCallback((dy: number) => (web ? webDragTo(node.current, Math.max(0, dy)) : drag.setValue(Math.max(0, dy))), [drag]);
  /** Released: past 110 px or a fast flick closes, otherwise springs back. */
  const release = useCallback(
    (dy: number, vy: number, doClose: () => void) => {
      if (dy > 110 || vy > 1) return doClose();
      if (web) webDragTo(node.current, 0, true);
      else Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 260, useNativeDriver: true }).start();
    },
    [drag],
  );

  const styles = useMemo(() => {
    if (web) return webSheetStyles(closing, centered);
    const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }), drag);
    return {
      backdrop: { opacity: progress } as unknown as StyleProp<ViewStyle>,
      sheet: (centered ? { opacity: progress, transform: [{ translateY }] } : { transform: [{ translateY }] }) as unknown as StyleProp<ViewStyle>,
    };
  }, [closing, centered, distance, progress, drag]);

  return { ref, open, close, dragTo, release, closing, backdrop: styles.backdrop, sheet: styles.sheet };
}
