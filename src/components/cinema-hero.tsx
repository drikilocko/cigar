import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CigarArt } from '@/components/cigar-art';
import { Glass } from '@/components/ui/glass';
import { closeMorph, useEscapeBack, useHeroMorph } from '@/lib/hero-morph';
import { DESKTOP_GUTTER, useIsDesktop } from '@/lib/layout';
import { colors, fonts, spacing, wrapperColors } from '@/theme';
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
export type HeroImage = {
  key: string;
  src: number | { uri: string };
  /** Licensed photo credit (catalog images). */
  credit?: { author: string; license: string; sourceUrl: string; brand?: boolean };
  /** User photo: can be removed / made the main photo. */
  mine?: boolean;
};

/**
 * Glass "← RETOUR" pill, fixed on screen (stays visible while scrolling). Pass it to
 * <Screen overlay={…}> on pages that open with a CinemaHero.
 */
export function HeroBack({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const self = useRef<ComponentRef<typeof View>>(null);
  // Web: shrinks the hero back into the card it was opened from (plain back otherwise); Escape too.
  useEscapeBack(onPress, self);
  return (
    <Pressable
      ref={self}
      accessibilityRole="button"
      accessibilityLabel="Retour"
      onPress={() => closeMorph(onPress)}
      hitSlop={8}
      style={({ pressed }) => [styles.back, { top: insets.top + spacing.md, left: desktop ? DESKTOP_GUTTER : PHONE_GUTTER }, pressed && { opacity: 0.8 }]}>
      <Glass radius={22} strong />
      <Text style={styles.backText}>← RETOUR</Text>
    </Pressable>
  );
}

export function CinemaHero({
  images,
  shade,
  title,
  description,
  caption,
  topRight,
  side,
  onAddPhotos,
  onRemovePhoto,
  onMakeMain,
}: {
  /** Gallery, swiped horizontally (main photo first). Empty → large cigar art. */
  images: HeroImage[];
  shade: WrapperShade;
  /** 1–2 lines, rendered uppercase. */
  title: [string, string?];
  description?: string;
  caption?: string;
  /** Glass chips top-right (wallet, stock badge…). */
  topRight?: ReactNode;
  /** Vertical action icons on the right edge (favori, partager…). */
  side?: ReactNode;
  /** Shows a "+ photos" button (pick one or several secondary photos). */
  onAddPhotos?: () => void;
  onRemovePhoto?: (key: string) => void;
  onMakeMain?: (key: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();
  const desktop = useIsDesktop();
  const gutter = desktop ? DESKTOP_GUTTER : PHONE_GUTTER;
  const height = desktop ? 560 : Math.max(460, Math.min(winH * 0.72, 620));
  const [w, setW] = useState(0);
  const [index, setIndex] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);
  // Web: grows out of the tapped card (lib/hero-morph); no-op on deep links / native.
  const wrapRef = useRef<ComponentRef<typeof View>>(null);
  useHeroMorph(wrapRef);
  // Title scales with the viewport; long words stay on one line at 320 px.
  const longest = Math.max(...title.filter(Boolean).map((t) => t!.length));
  // Room left of the side icon column (44 px + gap); the longest word is measured, not the whole line.
  const longestWord = Math.max(...title.filter(Boolean).flatMap((t) => t!.split(/\s+/)).map((x) => x.length));
  const avail = Math.min(winW, 1100) - gutter * 2 - (desktop ? 0 : 56);
  const lineFit = avail / (longest * 0.62);
  const wordFit = Math.min(avail / (longestWord * 0.64), desktop ? 56 : 40);
  const fontSize = Math.round(Math.min(desktop ? 84 : 64, Math.max(24, lineFit, wordFit)));
  const tint = wrapperColors[shade] ?? colors.surfaceHigh;
  const i = Math.min(index, Math.max(0, images.length - 1));
  const cur = images[i];

  // A new photo was added → show it.
  const count = images.length;
  const prevCount = useRef(count);
  useEffect(() => {
    if (count > prevCount.current && w) {
      pager.current?.scrollTo({ x: (count - 1) * w, animated: true });
      setIndex(count - 1);
    }
    prevCount.current = count;
  }, [count, w]);

  const goTo = (n: number) => {
    pager.current?.scrollTo({ x: n * w, animated: true });
    setIndex(n);
  };

  return (
    <View ref={wrapRef} style={[styles.wrap, { height, marginHorizontal: -gutter }]} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {images.length ? (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => w && setIndex(Math.round(e.nativeEvent.contentOffset.x / w))}
          style={StyleSheet.absoluteFill}
          decelerationRate="fast">
          {images.map((im) => (
            <Image key={im.key} source={im.src} style={{ width: w || winW, height }} contentFit="cover" transition={200} />
          ))}
        </ScrollView>
      ) : (
        <LinearGradient colors={[tint + '55', colors.bg]} style={[StyleSheet.absoluteFill, styles.center]}>
          <View style={{ transform: [{ rotate: '-24deg' }], opacity: 0.95 }}>
            <CigarArt shade={shade} width={Math.min(winW * 0.9, 620)} />
          </View>
        </LinearGradient>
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

      {/* Gallery controls: dots (tap to jump), main / remove for the user's own photos. */}
      {images.length > 1 && (
        <View style={[styles.dots, { top: insets.top + spacing.md + 56 }]}>
          {images.map((im, n) => (
            <Pressable key={im.key} hitSlop={6} accessibilityLabel={`Photo ${n + 1} sur ${images.length}`} onPress={() => goTo(n)}>
              <View style={[styles.dot, n === i && styles.dotOn]} />
            </Pressable>
          ))}
        </View>
      )}

      <View style={[styles.side, { right: gutter }]}>
        {side}
        {onAddPhotos && (
          <Pressable accessibilityRole="button" accessibilityLabel="Ajouter des photos" onPress={onAddPhotos} hitSlop={6} style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
            <Glass radius={22} />
            <Text style={styles.roundPlus}>＋</Text>
          </Pressable>
        )}
        {cur?.mine && onMakeMain && i > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel="Mettre en photo principale" onPress={() => { onMakeMain(cur.key); goTo(0); }} hitSlop={6} style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
            <Glass radius={22} />
            <Text style={styles.roundStar}>★</Text>
          </Pressable>
        )}
        {cur?.mine && onRemovePhoto && (
          <Pressable accessibilityRole="button" accessibilityLabel="Retirer cette photo" onPress={() => onRemovePhoto(cur.key)} hitSlop={6} style={({ pressed }) => [styles.round, pressed && { opacity: 0.8 }]}>
            <Glass radius={22} />
            <Text style={styles.roundX}>×</Text>
          </Pressable>
        )}
      </View>

      <View pointerEvents="box-none" style={[styles.copy, { left: gutter, right: gutter + 56 }]}>
        <View pointerEvents="none" style={{ gap: spacing.md }}>
          <Text style={[styles.title, { fontSize, lineHeight: Math.round(fontSize * 0.98) }]} numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.6}>
            {title.filter(Boolean).join('\n').toUpperCase()}
          </Text>
          {!!description && (
            <Text style={styles.desc} numberOfLines={3}>
              {description}
            </Text>
          )}
          {!!caption && <Text style={styles.caption}>{caption.toUpperCase()}</Text>}
        </View>
        {cur?.credit && (
          <Text style={styles.credit} accessibilityRole="link" onPress={() => Linking.openURL(cur.credit!.sourceUrl).catch(() => {})} numberOfLines={1}>
            Photo : {cur.credit.author} · {cur.credit.license}
            {cur.credit.brand ? ' · photo de la marque' : ''}
          </Text>
        )}
        {cur?.mine && <Text style={styles.credit}>{i === 0 ? 'Votre photo principale' : `Votre photo · ${i + 1}/${images.length}`}</Text>}
      </View>
    </View>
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
  roundPlus: { position: 'relative', zIndex: 1, fontSize: 22, lineHeight: 26, color: colors.gold, fontFamily: fonts.bold },
  roundStar: { position: 'relative', zIndex: 1, fontSize: 18, color: colors.gold },
  roundX: { position: 'relative', zIndex: 1, fontSize: 26, lineHeight: 28, color: colors.text },
  copy: { position: 'absolute', bottom: spacing.xl, gap: spacing.md },
  title: { fontFamily: fonts.display, color: '#FBF6EF', letterSpacing: -1.5, ...shadow },
  desc: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: 'rgba(251,246,239,0.88)', maxWidth: 460, ...shadow },
  caption: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 2.2, color: 'rgba(251,246,239,0.72)' },
  credit: { fontFamily: fonts.body, fontSize: 10.5, color: 'rgba(251,246,239,0.5)' },
});
