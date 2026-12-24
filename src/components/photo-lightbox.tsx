/**
 * Full-screen photo viewer (« agrandir »).
 *
 *  - open / close: backdrop fade + photo grows from 92 % (spring), closes in 200 ms;
 *  - swipe left / right between photos (rubber band at the ends), swipe down to close;
 *  - zoom: pinch + double-tap on phones; wheel / trackpad pinch + click on desktop;
 *    drag to pan when zoomed;
 *  - desktop: ‹ › arrows, ← → keys, Escape, + / − / 0;
 *  - thumbnails strip + licensed photo credit at the bottom.
 * Plain RN Animated + PanResponder (no gesture-handler / reanimated on web), transform and
 * opacity only, native driver on iOS / Android.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
  Easing,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/ui/glass';
import { useT } from '@/i18n';
import type { HeroImage } from '@/lib/photo-gallery';
import { colors, fonts, spacing } from '@/theme';

const web = Platform.OS === 'web';
const native = !web;
const MAX = 4;
const TAP_ZOOM = 2.5;
const reduced = web && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const finePointer = () => web && typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches;

type Touch = { pageX: number; pageY: number };
const touchesOf = (e: GestureResponderEvent): Touch[] => ((e.nativeEvent.touches as unknown as Touch[]) ?? []).slice(0, 2);
const dist = (t: Touch[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
const mid = (t: Touch[]) => ({ x: (t[0].pageX + t[1].pageX) / 2, y: (t[0].pageY + t[1].pageY) / 2 });

export function PhotoLightbox({
  images,
  index: start,
  visible,
  onClose,
  onIndex,
}: {
  images: HeroImage[];
  index: number;
  visible: boolean;
  onClose: () => void;
  /** The photo shown when it closes (the hero follows). */
  onIndex?: (i: number) => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [index, setIndexState] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const count = images.length;

  // Animated state + JS mirrors (gestures read the mirrors).
  const progress = useRef(new Animated.Value(0)).current;
  const pageX = useRef(new Animated.Value(-start * W)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const z = useRef({ s: 1, x: 0, y: 0 });
  const idx = useRef(start);
  const dims = useRef({ W, H });
  dims.current = { W, H };
  const closing = useRef(false);

  const setIndex = useCallback(
    (i: number) => {
      idx.current = i;
      setIndexState(i);
      onIndex?.(i);
    },
    [onIndex],
  );

  const applyZoom = useCallback(
    (s: number, x: number, y: number, animated = true) => {
      const { W: w, H: h } = dims.current;
      s = Math.min(MAX, Math.max(1, s));
      const mx = ((s - 1) * w) / 2;
      const my = ((s - 1) * h) / 2;
      x = s === 1 ? 0 : Math.max(-mx, Math.min(mx, x));
      y = s === 1 ? 0 : Math.max(-my, Math.min(my, y));
      z.current = { s, x, y };
      setZoomed(s > 1.01);
      if (animated && !reduced) {
        const cfg = { damping: 26, stiffness: 260, mass: 0.8, overshootClamping: true, useNativeDriver: native };
        Animated.parallel([
          Animated.spring(scale, { toValue: s, ...cfg }),
          Animated.spring(tx, { toValue: x, ...cfg }),
          Animated.spring(ty, { toValue: y, ...cfg }),
        ]).start();
      } else {
        scale.setValue(s);
        tx.setValue(x);
        ty.setValue(y);
      }
    },
    [scale, tx, ty],
  );

  /** Zoom by `factor` keeping the screen point (px, py) still. */
  const zoomAt = useCallback(
    (target: number, px: number, py: number, animated = true) => {
      const { W: w, H: h } = dims.current;
      const { s, x, y } = z.current;
      const s2 = Math.min(MAX, Math.max(1, target));
      // Point relative to the centre, in image space before the change.
      const cx = px - w / 2;
      const cy = py - h / 2;
      const ix = (cx - x) / s;
      const iy = (cy - y) / s;
      applyZoom(s2, cx - ix * s2, cy - iy * s2, animated);
    },
    [applyZoom],
  );

  const goTo = useCallback(
    (i: number, animated = true) => {
      const n = Math.max(0, Math.min(count - 1, i));
      if (n !== idx.current) applyZoom(1, 0, 0, false);
      setIndex(n);
      const to = -n * dims.current.W;
      if (animated && !reduced) Animated.spring(pageX, { toValue: to, damping: 28, stiffness: 300, mass: 0.9, overshootClamping: true, useNativeDriver: native }).start();
      else pageX.setValue(to);
    },
    [count, applyZoom, pageX, setIndex],
  );

  // Open / close.
  useEffect(() => {
    if (visible) {
      closing.current = false;
      setMounted(true);
      idx.current = start;
      setIndexState(start);
      pageX.setValue(-start * dims.current.W);
      dragY.setValue(0);
      applyZoom(1, 0, 0, false);
      progress.setValue(0);
      if (reduced) progress.setValue(1);
      else Animated.spring(progress, { toValue: 1, damping: 24, stiffness: 240, mass: 0.85, overshootClamping: true, useNativeDriver: native }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const done = () => {
      setMounted(false);
      onClose();
    };
    if (reduced) return done();
    Animated.timing(progress, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(done);
  }, [onClose, progress]);

  // Keep the page aligned on rotate / resize.
  useEffect(() => {
    pageX.setValue(-idx.current * W);
  }, [W, pageX]);

  // Keyboard (web): capture phase so the page's Escape (RETOUR / sheets) never sees it.
  useEffect(() => {
    if (!web || !mounted) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      const { W: w, H: h } = dims.current;
      if (k === 'Escape') close();
      else if (k === 'ArrowRight') goTo(idx.current + 1);
      else if (k === 'ArrowLeft') goTo(idx.current - 1);
      else if (k === '+' || k === '=') zoomAt(z.current.s * 1.5, w / 2, h / 2);
      else if (k === '-') zoomAt(z.current.s / 1.5, w / 2, h / 2);
      else if (k === '0') applyZoom(1, 0, 0);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mounted, close, goTo, zoomAt, applyZoom]);

  // Wheel / trackpad pinch (web).
  const stage = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!web || !mounted) return;
    const el = stage.current as unknown as HTMLElement | null;
    if (!el || !(el instanceof HTMLElement)) return;
    el.style.touchAction = 'none';
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
      zoomAt(z.current.s * k, e.clientX - r.left, e.clientY - r.top, false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [mounted, zoomAt]);

  // Gestures: pinch, pan (zoomed), page (not zoomed), pull down to close, taps.
  const g = useRef({ mode: '' as '' | 'pinch' | 'pan' | 'page' | 'down', d0: 0, s0: 1, x0: 0, y0: 0, m0: { x: 0, y: 0 }, t0: 0, lastTap: 0, moved: false });
  const stageOrigin = useRef({ x: 0, y: 0 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const st = g.current;
        st.mode = '';
        st.t0 = Date.now();
        st.moved = false;
        st.s0 = z.current.s;
        st.x0 = z.current.x;
        st.y0 = z.current.y;
        const ts = touchesOf(e);
        if (ts.length === 2) {
          st.mode = 'pinch';
          st.d0 = dist(ts);
          st.m0 = mid(ts);
        }
      },
      onPanResponderMove: (e, gs) => {
        const st = g.current;
        const { W: w, H: h } = dims.current;
        const ts = touchesOf(e);
        if (Math.abs(gs.dx) > 6 || Math.abs(gs.dy) > 6) st.moved = true;
        if (ts.length === 2) {
          if (st.mode !== 'pinch') {
            st.mode = 'pinch';
            st.d0 = dist(ts);
            st.m0 = mid(ts);
            st.s0 = z.current.s;
            st.x0 = z.current.x;
            st.y0 = z.current.y;
          }
          const s = Math.min(MAX, Math.max(0.85, (st.s0 * dist(ts)) / (st.d0 || 1)));
          const m = mid(ts);
          const cx = st.m0.x - stageOrigin.current.x - w / 2;
          const cy = st.m0.y - stageOrigin.current.y - h / 2;
          const ix = (cx - st.x0) / st.s0;
          const iy = (cy - st.y0) / st.s0;
          const x = cx - ix * s + (m.x - st.m0.x);
          const y = cy - iy * s + (m.y - st.m0.y);
          z.current = { s, x, y };
          scale.setValue(s);
          tx.setValue(x);
          ty.setValue(y);
          return;
        }
        if (st.mode === 'pinch') return;
        if (!st.mode && st.moved) {
          if (z.current.s > 1.01) st.mode = 'pan';
          else if (Math.abs(gs.dx) > Math.abs(gs.dy)) st.mode = 'page';
          else if (gs.dy > 0) st.mode = 'down';
          else st.mode = 'pan';
        }
        if (st.mode === 'pan' && z.current.s > 1.01) {
          const x = st.x0 + gs.dx;
          const y = st.y0 + gs.dy;
          z.current = { ...z.current, x, y };
          tx.setValue(x);
          ty.setValue(y);
        } else if (st.mode === 'page') {
          const atEdge = (idx.current === 0 && gs.dx > 0) || (idx.current === countRef.current - 1 && gs.dx < 0);
          pageX.setValue(-idx.current * w + (atEdge ? gs.dx * 0.3 : gs.dx));
        } else if (st.mode === 'down') {
          dragY.setValue(Math.max(0, gs.dy));
        }
      },
      onPanResponderRelease: (e, gs) => {
        const st = g.current;
        const { W: w } = dims.current;
        if (st.mode === 'pinch') {
          if (z.current.s < 1.05) applyZoom(1, 0, 0);
          else applyZoom(z.current.s, z.current.x, z.current.y);
        } else if (st.mode === 'pan') {
          applyZoom(z.current.s, z.current.x, z.current.y);
        } else if (st.mode === 'page') {
          const next = gs.dx < -w * 0.18 || gs.vx < -0.45 ? idx.current + 1 : gs.dx > w * 0.18 || gs.vx > 0.45 ? idx.current - 1 : idx.current;
          goToRef.current(next);
        } else if (st.mode === 'down') {
          if (gs.dy > 120 || gs.vy > 0.9) closeRef.current();
          else Animated.spring(dragY, { toValue: 0, damping: 22, stiffness: 280, useNativeDriver: native }).start();
        } else if (!st.moved && Date.now() - st.t0 < 350) {
          // Tap: click (mouse) or double-tap (touch) toggles the zoom at that point.
          const px = e.nativeEvent.pageX - stageOrigin.current.x;
          const py = e.nativeEvent.pageY - stageOrigin.current.y;
          const now = Date.now();
          const dbl = now - st.lastTap < 300;
          st.lastTap = dbl ? 0 : now;
          if (finePointer() || dbl) {
            if (z.current.s > 1.01) applyZoom(1, 0, 0);
            else zoomAtRef.current(TAP_ZOOM, px, py);
          }
        }
        st.mode = '';
      },
      onPanResponderTerminate: () => {
        applyZoomRef.current(z.current.s < 1.05 ? 1 : z.current.s, z.current.x, z.current.y);
        goToRef.current(idx.current);
        Animated.spring(dragY, { toValue: 0, useNativeDriver: native }).start();
        g.current.mode = '';
      },
    }),
  ).current;
  // The responder is created once: it reads the latest callbacks through refs.
  const countRef = useRef(count);
  countRef.current = count;
  const goToRef = useRef(goTo);
  goToRef.current = goTo;
  const closeRef = useRef(close);
  closeRef.current = close;
  const zoomAtRef = useRef(zoomAt);
  zoomAtRef.current = zoomAt;
  const applyZoomRef = useRef(applyZoom);
  applyZoomRef.current = applyZoom;

  // Keep the active thumbnail in view.
  const strip = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, index * 60 - W / 2 + 30), animated: true });
  }, [index, W]);

  if (!mounted || !count) return null;
  const cur = images[Math.min(index, count - 1)];
  const desktop = finePointer() && W >= 700;
  const fade = Animated.multiply(progress, dragY.interpolate({ inputRange: [0, 300], outputRange: [1, 0.25], extrapolate: 'clamp' }));

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: fade }]} />
      <Animated.View
        ref={stage}
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: progress,
            transform: [
              { translateY: dragY },
              { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            ],
          },
          web && ({ cursor: zoomed ? 'grab' : 'zoom-in', userSelect: 'none' } as object),
        ]}
        onLayout={(e) => {
          const el = stage.current as unknown as HTMLElement | null;
          if (web && el instanceof HTMLElement) {
            const r = el.getBoundingClientRect();
            stageOrigin.current = { x: r.left + window.scrollX, y: r.top + window.scrollY };
          } else stageOrigin.current = { x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y };
        }}
        accessibilityLabel={t('Photo {n} sur {total}', { n: index + 1, total: count })}
        {...pan.panHandlers}>
        <Animated.View style={{ flexDirection: 'row', width: W * count, height: H, transform: [{ translateX: pageX }] }}>
          {images.map((im, n) => {
            const active = n === index;
            return (
              <View key={im.key} style={{ width: W, height: H, overflow: 'hidden' }} pointerEvents="none">
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    active && { transform: [{ translateX: tx }, { translateY: ty }, { scale }] },
                  ]}>
                  <Image source={im.src} style={StyleSheet.absoluteFill} contentFit="contain" transition={120} />
                </Animated.View>
              </View>
            );
          })}
        </Animated.View>
      </Animated.View>

      {/* Chrome */}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <View style={[styles.top, { top: insets.top + spacing.md }]} pointerEvents="box-none">
          <View style={styles.counter}>
            <Glass radius={18} />
            <Text style={styles.counterText}>
              {index + 1} / {count}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Fermer')} onPress={close} hitSlop={10} style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
            <Glass radius={22} strong />
            <Ionicons name="close" size={22} color={colors.text} style={styles.onGlass} />
          </Pressable>
        </View>

        {desktop && count > 1 && (
          <>
            {index > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel={t('Photo précédente')} onPress={() => goTo(index - 1)} style={({ pressed }) => [styles.round, styles.arrow, { left: 24 }, pressed && { opacity: 0.8 }]}>
                <Glass radius={22} strong />
                <Ionicons name="chevron-back" size={22} color={colors.text} style={styles.onGlass} />
              </Pressable>
            )}
            {index < count - 1 && (
              <Pressable accessibilityRole="button" accessibilityLabel={t('Photo suivante')} onPress={() => goTo(index + 1)} style={({ pressed }) => [styles.round, styles.arrow, { right: 24 }, pressed && { opacity: 0.8 }]}>
                <Glass radius={22} strong />
                <Ionicons name="chevron-forward" size={22} color={colors.text} style={styles.onGlass} />
              </Pressable>
            )}
          </>
        )}

        <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]} pointerEvents="box-none">
          {cur?.credit ? (
            <Text style={styles.credit} accessibilityRole="link" onPress={() => Linking.openURL(cur.credit!.sourceUrl).catch(() => {})} numberOfLines={2}>
              {t('Photo : {author} · {license}', { author: cur.credit.author, license: cur.credit.license })}
              {cur.credit.brand ? ` · ${t('photo de la marque')}` : ''}
            </Text>
          ) : cur?.mine ? (
            <Text style={styles.credit}>{t('Votre photo')}</Text>
          ) : null}
          {!zoomed && (
            <Text style={styles.hint} numberOfLines={1}>
              {desktop ? t('Molette ou clic pour zoomer') : t('Pincez ou touchez deux fois pour zoomer')}
            </Text>
          )}
          {count > 1 && (
            <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
              {images.map((im, n) => (
                <Pressable
                  key={im.key}
                  accessibilityRole="button"
                  accessibilityLabel={t('Photo {n} sur {total}', { n: n + 1, total: count })}
                  accessibilityState={{ selected: n === index }}
                  onPress={() => goTo(n)}
                  style={[styles.thumb, n === index && styles.thumbOn]}>
                  <Image source={im.src} style={StyleSheet.absoluteFill} contentFit="cover" />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.97)' },
  top: { position: 'absolute', left: spacing.lg, right: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', justifyContent: 'center' },
  counterText: { position: 'relative', zIndex: 1, fontFamily: fonts.semibold, fontSize: 12.5, letterSpacing: 1.2, color: colors.text },
  round: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  onGlass: { position: 'relative', zIndex: 1 },
  arrow: { position: 'absolute', top: '50%', marginTop: -22 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: spacing.sm },
  credit: { fontFamily: fonts.body, fontSize: 11, color: 'rgba(251,246,239,0.7)', textAlign: 'center', paddingHorizontal: spacing.xl },
  hint: { fontFamily: fonts.body, fontSize: 10.5, color: 'rgba(251,246,239,0.4)' },
  strip: { gap: 8, paddingHorizontal: spacing.lg, paddingTop: spacing.xs },
  thumb: { width: 52, height: 52, borderRadius: 10, borderCurve: 'continuous', overflow: 'hidden', opacity: 0.5, borderWidth: 1.5, borderColor: 'transparent' },
  thumbOn: { opacity: 1, borderColor: colors.gold },
});
