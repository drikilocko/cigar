/**
 * MotionModal — one physical motion for every bottom sheet / pop-up of the app.
 *
 *   open  : backdrop fades in (opacity only) while the sheet springs up from the bottom
 *           (iOS-like spring, slight settle, no overshoot past the edge);
 *   close : sheet slides down with an accelerating curve, backdrop fades out, THEN unmounts —
 *           so closing is animated too (×, backdrop tap, Escape/back, drag down).
 *   drag  : pull the sheet down (touch or mouse) — past 110 px or a fast flick it closes,
 *           otherwise it springs back.
 *
 * transform/opacity only (GPU), native driver on iOS/Android. Children render the sheet itself
 * (positioned as before, e.g. absolute bottom). Inside, call `useSheetClose()` for buttons that
 * should close with the animation. `centered` = desktop dialog style: fade + small rise + scale.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { cascade } from './cascade';

const native = Platform.OS !== 'web';
const reduced =
  Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A downward drag inside a list that is not at its top scrolls the list, it doesn't close the sheet. */
function insideScrolledList(target: unknown): boolean {
  if (Platform.OS !== 'web') return false;
  for (let n = target as HTMLElement | null; n && n !== document.body; n = n.parentElement)
    if (n.scrollTop > 0) return true;
  return false;
}

const CloseCtx = createContext<() => void>(() => {});
/** Close the surrounding MotionModal with its exit animation. */
export const useSheetClose = () => useContext(CloseCtx);

export function MotionModal({
  visible = true,
  onClose,
  children,
  centered = false,
  backdropLabel = 'Fermer',
  dragToClose = true,
}: {
  visible?: boolean;
  onClose: () => void;
  /** The sheet. A function receives `close` (animated close) for its own × / Annuler buttons. */
  children: ReactNode | ((close: () => void) => ReactNode);
  centered?: boolean;
  backdropLabel?: string;
  dragToClose?: boolean;
}) {
  const { height: winH } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const content = useRef<ComponentRef<typeof View>>(null);
  const [opens, setOpens] = useState(0);

  const animateIn = useCallback(() => {
    closing.current = false;
    drag.setValue(0);
    progress.setValue(0);
    if (reduced) return progress.setValue(1);
    Animated.spring(progress, { toValue: 1, damping: 24, stiffness: 230, mass: 0.9, overshootClamping: true, useNativeDriver: native }).start();
  }, [drag, progress]);

  const animateOut = useCallback(
    (then: () => void) => {
      if (reduced) return then();
      Animated.timing(progress, { toValue: 0, duration: 230, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => then());
    },
    [progress],
  );

  // Parent-controlled visibility (visible prop toggles).
  useEffect(() => {
    if (visible) {
      setMounted(true);
      setOpens((n) => n + 1);
      animateIn();
    } else if (mounted && !closing.current) {
      closing.current = true;
      animateOut(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Close requested from inside (×, backdrop, Escape, drag): animate, then tell the parent.
  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    animateOut(() => {
      setMounted(false);
      onCloseRef.current();
    });
  }, [animateOut]);

  // Web: a sheet built without <Stagger> (new ones included) still shows its pieces one by one.
  useEffect(() => {
    if (native || reduced || !mounted) return;
    const el = content.current as unknown as HTMLElement | null;
    if (el && !el.querySelector('[data-stagger]')) cascade(el, centered ? 60 : 110, 12, false);
  }, [opens, mounted, centered]);

  // Escape on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || !mounted) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && requestClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mounted, requestClose]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (e, g) =>
        dragToClose && !centered && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4 && !insideScrolledList(e.nativeEvent.target),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) requestClose();
        else Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 280, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: native }).start(),
    }),
  ).current;

  if (!mounted) return null;

  const sheetMotion = centered
    ? {
        opacity: progress,
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
      }
    : {
        transform: [{ translateY: Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [winH, 0] }), drag) }],
      };

  return (
    <Modal visible transparent animationType="none" onRequestClose={requestClose} statusBarTranslucent>
      <CloseCtx.Provider value={requestClose}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable onPress={requestClose} accessibilityLabel={backdropLabel} style={[StyleSheet.absoluteFill, NO_FX]} />
        </Animated.View>
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, sheetMotion]} {...pan.panHandlers}>
          <View ref={content} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            {typeof children === 'function' ? children(requestClose) : children}
          </View>
        </Animated.View>
      </CloseCtx.Provider>
    </Modal>
  );
}

// An own (empty) transform tells the platform press animation to leave the backdrop alone.
const NO_FX = { transform: [] };

const styles = StyleSheet.create({
  // The app's own dark (#0F0B08) instead of neutral black, with a soft blur behind (web).
  backdrop: {
    backgroundColor: 'rgba(15,11,8,0.74)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(10px) saturate(120%)', WebkitBackdropFilter: 'blur(10px) saturate(120%)' } as object) : null),
  },
});
