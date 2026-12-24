import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Frosted-glass background layer (absolute fill — put it as the FIRST child of a
 * container that has a borderRadius + overflow hidden).
 *
 * - iOS 26+: Apple's real Liquid Glass (UIGlassEffect) via expo-glass-effect.
 * - Older iOS: UIKit system material blur (same as iOS tab bars).
 * - Android: real-time blur (Dimezis) with a warm tint.
 */
const liquid = Platform.OS === 'ios' && isLiquidGlassAvailable();

export function Glass({
  style,
  radius,
  strong,
  rim = true,
}: {
  /** Web-only perf hint (no backdrop-filter for glass that scrolls); native keeps its blur. */
  cheap?: boolean;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** Denser tint for surfaces that carry text over busy content (sheets). */
  strong?: boolean;
  /** Bright edge line. Off for edge-to-edge bars (sticky headers). */
  rim?: boolean;
}) {
  const shape = [StyleSheet.absoluteFill, radius != null && { borderRadius: radius, borderCurve: 'continuous' as const }, style];

  if (liquid) {
    return (
      <GlassView
        pointerEvents="none"
        style={shape}
        glassEffectStyle="regular"
        colorScheme="dark"
        tintColor={strong ? 'rgba(23,21,19,0.55)' : 'rgba(23,21,19,0.25)'}
      />
    );
  }

  return (
    <View pointerEvents="none" style={[shape, { overflow: 'hidden' }]}>
      <BlurView
        style={StyleSheet.absoluteFill}
        intensity={Platform.OS === 'ios' ? 80 : 60}
        tint={Platform.OS === 'ios' ? 'systemChromeMaterialDark' : 'dark'}
        experimentalBlurMethod="dimezisBlurView"
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? 'rgba(23,21,19,0.6)' : 'rgba(30,27,24,0.35)' }]} />
      {/* Specular rim: the thin bright top edge that sells "glass". */}
      {rim && <View style={[StyleSheet.absoluteFill, styles.rim, radius != null && { borderRadius: radius, borderCurve: 'continuous' }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  rim: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    borderTopColor: 'rgba(255,255,255,0.28)',
  },
});
