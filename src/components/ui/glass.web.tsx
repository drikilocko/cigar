import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Web glass: CSS backdrop-filter (blur + saturation boost, like iOS materials),
 * a warm translucent tint, a light rim on the top edge and an inner sheen.
 * Pure CSS: no JS, no extra bundle weight.
 */
// Browsers without backdrop-filter (old Firefox, some WebViews): denser tint so text stays legible.
const canBlur =
  typeof CSS === 'undefined' || !CSS.supports
    ? true
    : CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');

export function Glass({
  style,
  radius,
  strong,
  rim = true,
  cheap,
}: {
  style?: StyleProp<ViewStyle>;
  radius?: number;
  strong?: boolean;
  /** Bright edge line. Off for edge-to-edge bars (sticky headers). */
  rim?: boolean;
  /**
   * Perf: glass look WITHOUT backdrop-filter (tint + gradient sheen + rim). Use it for glass
   * that scrolls with the content (buttons on cards/heroes, in-page pills, glass nested in a
   * blurred bar): a live blur there re-renders on every scrolled frame. Fixed / sticky
   * surfaces (tab bar, docks, sticky bars, sheets) keep the real blur.
   */
  cheap?: boolean;
}) {
  const flat = cheap || !canBlur;
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        flat ? styles.cheap : styles.glass,
        strong && (flat ? styles.cheapStrong : styles.strong),
        !rim && styles.noRim,
        radius != null && { borderRadius: radius },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  glass: {
    backgroundColor: 'rgba(34,30,26,0.52)',
    // react-native-web forwards these as CSS (with the -webkit- prefix for Safari).
    backdropFilter: 'blur(22px) saturate(180%)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderTopColor: 'rgba(255,255,255,0.22)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -10px 24px rgba(0,0,0,0.18)',
  } as ViewStyle,
  // Dense tint hides most of the blur: a smaller radius looks the same and costs far less per frame
  // (sticky bars and sheets are wide surfaces).
  strong: { backgroundColor: 'rgba(23,21,19,0.78)', backdropFilter: 'blur(14px) saturate(160%)' } as ViewStyle,
  cheap: {
    backgroundColor: 'rgba(40,35,30,0.74)',
    backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 46%, rgba(0,0,0,0.08) 100%)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderTopColor: 'rgba(255,255,255,0.22)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -10px 24px rgba(0,0,0,0.18)',
  } as ViewStyle,
  cheapStrong: { backgroundColor: 'rgba(26,23,20,0.9)' },
  noRim: { borderWidth: 0, boxShadow: 'none' } as ViewStyle,
});
