import { Platform, useWindowDimensions } from 'react-native';

import { useStore } from '@/store';

/** Desktop layout breakpoint (web only): sidebar navigation + wide content. */
export const DESKTOP_MIN = 900;
/** Side padding of desktop screens. */
export const DESKTOP_GUTTER = 30;
/** Side padding of phone screens (Screen content, TopBar, StickyBar, rails' first inset). */
export const PAGE_GUTTER = 14;
/** Expanded desktop sidebar width. */
export const SIDEBAR_W = 252;
/** Icon-only (collapsed) desktop sidebar width. */
export const SIDEBAR_COLLAPSED_W = 76;
/** Sidebar margin from the window edges; content starts after width + this. */
export const SIDEBAR_MARGIN = 16;
/** Below this width the sidebar starts collapsed unless the user chose otherwise. */
const AUTO_EXPAND_MIN = 1200;

export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN;
}

/** Page side padding for the current layout: PAGE_GUTTER on phones, DESKTOP_GUTTER on desktop. */
export function usePageGutter(): number {
  return useIsDesktop() ? DESKTOP_GUTTER : PAGE_GUTTER;
}

/** Is the desktop sidebar collapsed (icons only)? The user's choice wins over the width default. */
export function useSidebarCollapsed(): boolean {
  const { width } = useWindowDimensions();
  const pref = useStore((s) => s.settings.sidebarCollapsed);
  return pref ?? width < AUTO_EXPAND_MIN;
}

/** Current desktop sidebar width in px (0 on phone layouts). */
export function useSidebarWidth(): number {
  const desktop = useIsDesktop();
  const collapsed = useSidebarCollapsed();
  if (!desktop) return 0;
  return collapsed ? SIDEBAR_COLLAPSED_W : SIDEBAR_W;
}
