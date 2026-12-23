import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Web glass: CSS backdrop-filter (blur + saturation boost, like iOS materials),
 * a warm translucent tint, a light rim on the top edge and an inner sheen.
 * Pure CSS: no JS, no extra bundle weight.
 */
export function Glass({
  style,
  radius,
  strong,
  rim = true,
}: {
  style?: StyleProp<ViewStyle>;
  radius?: number;
  strong?: boolean;
  /** Bright edge line. Off for edge-to-edge bars (sticky headers). */
  rim?: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.glass,
        strong && styles.strong,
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
  strong: { backgroundColor: 'rgba(23,21,19,0.78)' },
  noRim: { borderWidth: 0, boxShadow: 'none' } as ViewStyle,
});
