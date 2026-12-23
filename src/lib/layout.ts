import { Platform, useWindowDimensions } from 'react-native';

/** Desktop layout breakpoint (web only): sidebar navigation + wide content. */
export const DESKTOP_MIN = 900;
/** ≈ 1 cm of side padding on desktop screens. */
export const DESKTOP_GUTTER = 38;
export const SIDEBAR_W = 252;

export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN;
}
