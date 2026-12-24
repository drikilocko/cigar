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
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, PanResponder, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useSheetMotion } from './sheet-motion';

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
  const motion = useSheetMotion(centered, centered ? 24 : winH);
  const closing = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Parent-controlled visibility (visible prop toggles).
  useEffect(() => {
    if (visible) {
      closing.current = false;
      setMounted(true);
      motion.open();
    } else if (mounted && !closing.current) {
      closing.current = true;
      motion.close(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Close requested from inside (×, backdrop, Escape, drag): animate, then tell the parent.
  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    motion.close(() => {
      setMounted(false);
      onCloseRef.current();
    });
  }, [motion]);

  // Escape on web.
  useEffect(() => {
    if (Platform.OS !== 'web' || !mounted) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && requestClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mounted, requestClose]);

  const live = useRef({ motion, requestClose, dragToClose, centered });
  live.current = { motion, requestClose, dragToClose, centered };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (e, g) =>
        live.current.dragToClose && !live.current.centered && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.4 && !insideScrolledList(e.nativeEvent.target),
      onPanResponderMove: (_, g) => live.current.motion.dragTo(g.dy),
      onPanResponderRelease: (_, g) => live.current.motion.release(g.dy, g.vy, live.current.requestClose),
      onPanResponderTerminate: () => live.current.motion.release(0, 0, () => {}),
    }),
  ).current;

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={requestClose} statusBarTranslucent>
      <CloseCtx.Provider value={requestClose}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, motion.backdrop]}>
          <Pressable onPress={requestClose} accessibilityLabel={backdropLabel} style={[StyleSheet.absoluteFill, NO_FX]} />
        </Animated.View>
        <Animated.View ref={motion.ref} pointerEvents="box-none" style={[StyleSheet.absoluteFill, motion.sheet]} {...pan.panHandlers}>
          <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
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
