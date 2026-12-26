import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoLightbox } from '@/components/photo-lightbox';
import { PhotoSheet } from '@/components/photo-sheet';
import { Glass } from '@/components/ui/glass';
import { useT } from '@/i18n';
import { tap as tapFx } from '@/components/ui/primitives';
import { closeMorph, useEscapeBack, useHeroMorph } from '@/lib/hero-morph';
import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import { MAX_USER_PHOTOS } from '@/lib/photo-gallery';
import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';
import type { HeroImage, PhotoGallery } from '@/lib/photo-gallery';
import { colors, fonts, radius, spacing, wrapperColors } from '@/theme';
import type { WrapperShade } from '@/types';

/** Page side padding on phones (mirrors the shared PAGE_GUTTER): the hero bleeds by exactly this much. */
const PHONE_GUTTER = 14;

/**
 * Edge-to-edge "landing" hero for detail pages: full-bleed photo (or large cigar art),
 * huge uppercase title over the image, short description, spaced caption, glass
 * "← RETOUR" pill, and a bottom shade that melts the image into the app background.
 *
 * Use as the FIRST child of <Screen fullBleed>. It bleeds over the Screen's
 * horizontal padding and the status bar.
 */
export type { HeroImage } from '@/lib/photo-gallery';

/**
 * Glass "← RETOUR" pill, fixed on screen (stays visible while scrolling). Pass it to
 * <Screen overlay={…}> on pages that open with a CinemaHero.
 */
export function HeroBack({ onPress }: { onPress: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const self = useRef<ComponentRef<typeof View>>(null);
  // Web: shrinks the hero back into the card it was opened from (plain back otherwise); Escape too.
  useEscapeBack(onPress, self);
  return (
    <Pressable
      ref={self}
      accessibilityRole="button"
      accessibilityLabel={t('Retour')}
      onPress={() => closeMorph(onPress)}
      hitSlop={8}
      style={({ pressed }) => [styles.back, { top: insets.top + spacing.md, left: desktop ? DESKTOP_GUTTER : PHONE_GUTTER }, pressed && { opacity: 0.8 }]}>
      <Glass radius={22} strong />
      <Text style={styles.backText}>{t('← RETOUR')}</Text>
    </Pressable>
  );
}

export function CinemaHero({
  images: imagesProp,
  gallery,
  shade,
  title,
  description,
  caption,
  onTitlePress,
  topRight,
  side,
}: {
  /** Gallery, swiped horizontally (main photo first). Empty → large cigar art. Ignored with `gallery`. */
  images?: HeroImage[];
  /**
   * Editable gallery (lib/photo-gallery): tap = enlarge (lightbox), long-press or the
   * « Modifier les photos » button = action sheet (add / replace / main / delete / hide).
   */
  gallery?: PhotoGallery;
  shade: WrapperShade;
  /** 1–2 lines, rendered uppercase. */
  title: [string, string?];
  description?: string;
  caption?: string;
  /** Tap the name / caption to edit them (opens the edit pop-up). */
  onTitlePress?: () => void;
  /** Glass chips top-right (wallet, stock badge…). */
  topRight?: ReactNode;
  /** Vertical action icons on the right edge (favori, partager…). */
  side?: ReactNode;
}) {
  const t = useT();
  const images = gallery?.images ?? imagesProp ?? [];
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const desktop = useIsDesktop();
  const gutter = desktop ? DESKTOP_GUTTER : PHONE_GUTTER;
  const height = desktop ? 560 : Math.max(460, Math.min(winH * 0.72, 620));
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const pager = useRef<ScrollViewInstance>(null);
  // Web: grows out of the tapped card (lib/hero-morph); no-op on deep links / native.
  const wrapRef = useRef<ComponentRef<typeof View>>(null);
  useHeroMorph(wrapRef);
  // Title scales with the viewport; long words stay on one line at 320 px.
  const longest = Math.max(...title.filter(Boolean).map((x) => x!.length));
  // Room left of the side icon column (44 px + gap); the longest word is measured, not the whole line.
  const longestWord = Math.max(...title.filter(Boolean).flatMap((x) => x!.split(/\s+/)).map((x) => x.length));
  const avail = Math.min(winW, 1100) - gutter * 2 - (desktop ? 0 : 56);
  const lineFit = avail / (longest * 0.62);
  const wordFit = Math.min(avail / (longestWord * 0.64), desktop ? 56 : 40);
  const fontSize = Math.round(Math.min(desktop ? 84 : 64, Math.max(24, lineFit, wordFit)));
  const tint = wrapperColors[shade] ?? colors.surfaceHigh;
  const i = Math.min(index, Math.max(0, images.length - 1));
  const cur = images[i];

  const goTo = useCallback(
    (n: number, animated = true) => {
      pager.current?.scrollTo({ x: n * w, animated });
      setIndex(n);
    },
    [w],
  );

  // Endless carousel: a copy of the first photo sits after the last one. Sliding onto that copy
  // then silently jumping back to the real first photo makes the first come right after the last.
  const loop = images.length > 1;
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userAt = useRef(0); // last manual interaction: autoplay waits a while after it
  const onPagerScroll = (x: number) => {
    if (!w) return;
    const raw = Math.round(x / w);
    setIndex(loop ? raw % images.length : raw);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (loop && raw >= images.length) pager.current?.scrollTo({ x: 0, animated: false });
    }, 160);
  };
  // Auto-slide every 4.5 s (paused while the user touches the gallery, a viewer/sheet is open,
  // the tab is hidden, or the user prefers reduced motion).
  useEffect(() => {
    if (!loop || !w || viewer != null || sheet) return;
    if (Platform.OS === 'web' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      if (Platform.OS === 'web' && document.hidden) return;
      if (Date.now() - userAt.current < 7000) return;
      const next = (Math.min(index, images.length - 1) + 1);
      pager.current?.scrollTo({ x: next * w, animated: true });
    }, 4500);
    return () => clearInterval(id);
  }, [loop, w, viewer, sheet, index, images.length]);
  useEffect(() => () => void (settle.current && clearTimeout(settle.current)), []);

  // A photo was added → show it; the list was reordered (new main…) → follow the same photo.
  const keys = images.map((x) => x.key).join('|');
  const prev = useRef({ keys, count: images.length, key: cur?.key });
  useEffect(() => {
    const p = prev.current;
    if (keys !== p.keys && w) {
      const added = images.length > p.count;
      const keep = images.findIndex((x) => x.key === p.key);
      const n = added ? images.findIndex((x) => !p.keys.split('|').includes(x.key)) : keep;
      if (n >= 0) goTo(n, added);
      else goTo(Math.min(i, images.length - 1), false);
    }
    prev.current = { keys, count: images.length, key: images[Math.min(index, images.length - 1)]?.key };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, w]);

  // « Photo supprimée · Annuler » toast.
  const [toast, setToast] = useState<{ label: string; undo: () => void } | null>(null);
  const toastA = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideToast = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(toastA, { toValue: 0, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start(({ finished }) => finished && setToast(null));
  }, [toastA]);
  const showToast = (label: string, undo: () => void) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ label, undo });
    Animated.spring(toastA, { toValue: 1, damping: 22, stiffness: 260, useNativeDriver: Platform.OS !== 'web' }).start();
    timer.current = setTimeout(hideToast, 5000);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const openSheet = () => {
    tapFx();
    setSheet(true);
  };
  // Web touch: the browser's touch stream doesn't always reach the Pressable long-press, so a
  // tiny timer does it (moved > 10 px = a swipe, cancelled); the click that follows is ignored.
  const lp = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; fired: boolean }>({ timer: null, x: 0, y: 0, fired: false });
  const lpClear = () => {
    if (lp.current.timer) clearTimeout(lp.current.timer);
    lp.current.timer = null;
  };
  const touchLongPress =
    Platform.OS === 'web' && gallery
      ? {
          onTouchStart: (e: { nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> } }) => {
            const tch = e.nativeEvent.touches[0];
            lpClear();
            lp.current = {
              x: tch?.pageX ?? 0,
              y: tch?.pageY ?? 0,
              fired: false,
              timer: setTimeout(() => {
                lp.current.fired = true;
                openSheet();
              }, 450),
            };
          },
          onTouchMove: (e: { nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> } }) => {
            const tch = e.nativeEvent.touches[0];
            if (tch && Math.hypot(tch.pageX - lp.current.x, tch.pageY - lp.current.y) > 10) lpClear();
          },
          // Long-press fired: cancel the click the browser synthesizes (it would hit the sheet's backdrop).
          onTouchEnd: (e: { preventDefault: () => void }) => {
            lpClear();
            if (lp.current.fired) e.preventDefault();
          },
          onTouchCancel: lpClear,
        }
      : null;
  const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none', WebkitTouchCallout: 'none', cursor: 'zoom-in' } as object) : null;

  return (
    <>
    <View ref={wrapRef} style={[styles.wrap, { height, marginHorizontal: -gutter }]} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {images.length ? (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => onPagerScroll(e.nativeEvent.contentOffset.x)}
          onScrollBeginDrag={() => (userAt.current = Date.now())}
          onTouchStart={() => (userAt.current = Date.now())}
          style={StyleSheet.absoluteFill}
          decelerationRate="fast">
          {(loop ? [...images, images[0]] : images).map((im, k) => {
            const n = k % images.length;
            return (
            <Pressable
              key={k < images.length ? im.key : `${im.key}-loop`}
              accessibilityRole="imagebutton"
              accessibilityLabel={t('Agrandir la photo {n} sur {total}', { n: n + 1, total: images.length })}
              accessibilityHint={gallery ? t('Appui long pour modifier les photos') : undefined}
              onPress={() => {
                if (lp.current.fired) return void (lp.current.fired = false);
                setViewer(n);
              }}
              onLongPress={gallery ? openSheet : undefined}
              delayLongPress={420}
              style={[{ width: w || winW, height }, noSelect]}>
              {/* Touch handlers on an inner View: Pressable overrides its own onTouch* props. */}
              <View style={StyleSheet.absoluteFill} {...touchLongPress}>
                <Image source={im.src} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} priority={n === i ? 'high' : 'low'} loading={n === i ? 'eager' : 'lazy'} cachePolicy="memory-disk" />
              </View>
            </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <>
          <Image source={DEFAULT_CIGAR_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" priority="high" loading="eager" cachePolicy="memory-disk" />
          <LinearGradient colors={[tint + '35', 'rgba(8,6,4,0.76)']} style={StyleSheet.absoluteFill} />
        </>
      )}

      {/* Legibility: top shade for the status bar / back pill, bottom shade synced with the app bg. */}
      <LinearGradient pointerEvents="none" colors={['rgba(15,11,8,0.55)', 'transparent']} style={[styles.topShade, { height: insets.top + 120 }]} />
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', colors.bg + '99', colors.bg + 'E0', colors.bg]}
        locations={[0, 0.45, 0.8, 1]}
        style={styles.bottomShade}
      />

      {topRight && <View style={[styles.topRight, { top: insets.top + spacing.md, right: gutter }]}>{topRight}</View>}

      {/* Gallery dots (tap to jump). */}
      {images.length > 1 && (
        <View style={[styles.dots, { top: insets.top + spacing.md + 56 }]} pointerEvents="box-none">
          {images.map((im, n) => (
            <Pressable key={im.key} hitSlop={6} accessibilityLabel={t('Photo {n} sur {total}', { n: n + 1, total: images.length })} onPress={() => goTo(n)}>
              <View style={[styles.dot, n === i && styles.dotOn]} />
            </Pressable>
          ))}
        </View>
      )}

      {toast && (
        <Animated.View
          style={[
            styles.toast,
            { top: insets.top + spacing.md + 80, opacity: toastA, transform: [{ translateY: toastA.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] },
          ]}>
          <Glass radius={22} strong />
          <Text style={styles.toastText} numberOfLines={1}>
            {toast.label}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              toast.undo();
              hideToast();
            }}
            hitSlop={10}>
            <Text style={styles.toastUndo}>{t('Annuler')}</Text>
          </Pressable>
        </Animated.View>
      )}

      <View style={[styles.side, { right: gutter }]}>
        {side}
        {gallery && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Modifier les photos')}
            onPress={openSheet}
            hitSlop={6}
            style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
            <Glass radius={22} cheap />
            <Ionicons name={images.length ? 'images-outline' : 'camera-outline'} size={20} color={colors.gold} style={styles.onGlass} />
          </Pressable>
        )}
      </View>

      <View pointerEvents="box-none" style={[styles.copy, { left: gutter, right: gutter + 56 }]}>
        <Pressable
          disabled={!onTitlePress}
          onPress={onTitlePress}
          accessibilityRole={onTitlePress ? 'button' : undefined}
          accessibilityLabel={onTitlePress ? 'Modifier' : undefined}
          style={({ pressed }) => [{ gap: spacing.md, alignSelf: 'flex-start' }, pressed && { opacity: 0.75 }]}>
          <Text style={[styles.title, { fontSize, lineHeight: Math.round(fontSize * 0.98) }]} numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.6}>
            {title.filter(Boolean).join('\n').toUpperCase()}
          </Text>
          {!!caption && <Text style={styles.caption}>{caption.toUpperCase()}</Text>}
        </Pressable>
      </View>

      <PhotoLightbox images={images} index={viewer ?? i} visible={viewer != null} onClose={() => setViewer(null)} onIndex={(n) => goTo(n, false)} />
      {gallery && (
        <PhotoSheet
          gallery={gallery}
          visible={sheet}
          index={i}
          onClose={() => setSheet(false)}
          onSelect={(n) => goTo(n)}
          onEnlarge={(n) => setTimeout(() => setViewer(n), 240)}
          onRemoved={showToast}
        />
      )}
    </View>
    {!!description && (
      <View style={[styles.descriptionBlock, { marginHorizontal: gutter }]}>
        <Text style={styles.desc}>{description}</Text>
      </View>
    )}
    {gallery && (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.previewStrip, { marginHorizontal: gutter }]}
        contentContainerStyle={styles.previewContent}>
        {images.slice(1, 4).map((image) => {
          const photoIndex = images.indexOf(image);
          return (
            <Pressable
              key={image.key}
              accessibilityRole="button"
              accessibilityLabel={t('Photo {n} sur {total}', { n: photoIndex + 1, total: images.length })}
              onPress={() => goTo(photoIndex)}
              style={({ pressed }) => [styles.preview, photoIndex === i && styles.previewOn, pressed && { opacity: 0.75 }]}>
              <Image source={image.src} style={StyleSheet.absoluteFill} contentFit="cover" />
            </Pressable>
          );
        })}
        {gallery.userPhotoCount < MAX_USER_PHOTOS && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Ajouter une photo')}
            onPress={openSheet}
            style={({ pressed }) => [styles.preview, styles.addPreview, pressed && { opacity: 0.75 }]}>
            <Ionicons name="add" size={28} color={colors.gold} />
          </Pressable>
        )}
      </ScrollView>
    )}
    </>
  );
}

const shadow = Platform.select({ web: { textShadow: '0 2px 18px rgba(0,0,0,0.45)' } as object, default: { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 18, textShadowOffset: { width: 0, height: 2 } } });

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.bg, marginBottom: spacing.md },
  center: { alignItems: 'center', justifyContent: 'center' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  bottomShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '58%' },
  back: {
    position: 'absolute',
    zIndex: 50,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  backText: { fontFamily: fonts.semibold, fontSize: 12.5, letterSpacing: 1.6, color: colors.text },
  topRight: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, zIndex: 3 },
  side: { position: 'absolute', bottom: 120, gap: spacing.lg, alignItems: 'center', zIndex: 3 },
  dots: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 7, zIndex: 3 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(251,246,239,0.4)' },
  dotOn: { width: 20, backgroundColor: colors.gold },
  round: { width: 44, height: 44, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  onGlass: { position: 'relative', zIndex: 1 },
  previewStrip: { flexGrow: 0, marginTop: spacing.sm, marginBottom: spacing.lg },
  previewContent: { gap: spacing.sm },
  descriptionBlock: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.gold,
  },
  preview: {
    width: 78,
    height: 112,
    overflow: 'hidden',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  previewOn: { borderColor: colors.gold, borderWidth: 2 },
  addPreview: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.goldDeep },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 6,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  toastText: { position: 'relative', zIndex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  toastUndo: { position: 'relative', zIndex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.gold, letterSpacing: 0.4 },
  copy: { position: 'absolute', bottom: spacing.xl, gap: spacing.md },
  title: { fontFamily: fonts.display, color: '#FBF6EF', letterSpacing: -1.5, ...shadow },
  desc: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: 'rgba(251,246,239,0.88)', maxWidth: 460, ...shadow },
  caption: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 2.2, color: 'rgba(251,246,239,0.72)' },
});
