/**
 * Sea Cave design system.
 * Dark "humidor" palette: deep tobacco-charcoal surfaces, warm gold accent,
 * Space Grotesk display titles + IBM Plex Mono minimal editorial body.
 */
import { Platform } from 'react-native';

export const colors = {
  // Espresso-black base with warm undertones (not neutral grey)
  bg: '#000000',
  bgElevated: '#16110D',
  surface: '#1C1611',
  surfaceHigh: '#261E17',
  border: '#2B221A',
  borderStrong: '#3D3125',

  // Cream paper text
  text: '#F6ECDF',
  textMuted: '#B4A38E',
  textFaint: '#76675A',

  // Burnished brass — the one hero accent
  gold: '#E6BA6C',
  goldSoft: 'rgba(230,186,108,0.13)',
  goldDeep: '#A87A39',
  onGold: '#1C1309',

  // Ember (fire, live states) and leaf (healthy humidity)
  ember: '#E9784A',
  emberSoft: 'rgba(233,120,74,0.14)',
  success: '#8DBB8E',
  successSoft: 'rgba(141,187,142,0.14)',
  warning: '#E9A23B',
  danger: '#E5585B',
  dangerSoft: 'rgba(229,88,91,0.14)',
  info: '#8FB1DE',

  overlay: 'rgba(8,6,4,0.66)',
} as const;

/** Signature gradients (brass foil, ember glow). */
export const gradients = {
  brass: ['#F3D08C', '#E6BA6C', '#B8853F'] as const,
  ember: ['#F08A55', '#C9512A'] as const,
  card: ['#221B15', '#18130F'] as const,
};

/** Wrapper shade -> color used for cigar art & chips. */
export const wrapperColors: Record<string, string> = {
  'Double Claro': '#9C9A5A',
  Claro: '#C9A46A',
  Natural: '#B07A45',
  'Colorado Claro': '#A0663A',
  Colorado: '#8A522C',
  'Colorado Maduro': '#6E3F22',
  Maduro: '#4E2C18',
  Oscuro: '#2E1A10',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

/**
 * On web each family carries a metric-compatible system fallback, so with
 * `font-display: swap` text is painted immediately in a mono/grotesque look-alike
 * (never in the browser's default serif) until the WOFF2 arrives.
 */
const MONO_FB = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
const SANS_FB = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const face = (name: string, fallback: string) =>
  Platform.OS === 'web' ? `${name}, ${fallback}` : name;

export const fonts = {
  // Space Grotesk: minimal grotesque with a technical edge, for titles & display only.
  display: face('SpaceGrotesk_700Bold', SANS_FB),
  displaySemi: face('SpaceGrotesk_600SemiBold', SANS_FB),
  // Editorial italic accent (home greeting, item tagline): mono italic reads like a typewritten note.
  displayItalic: face('IBMPlexMono_400Regular_Italic', MONO_FB),
  // IBM Plex Mono: minimal editorial monospace for all UI/body text. Bold weights carry
  // prices, values, counts, active labels and CTAs.
  body: face('IBMPlexMono_400Regular', MONO_FB),
  italic: face('IBMPlexMono_400Regular_Italic', MONO_FB),
  medium: face('IBMPlexMono_500Medium', MONO_FB),
  semibold: face('IBMPlexMono_600SemiBold', MONO_FB),
  // Mono 700 reads like a slab at UI sizes: `bold` stays SemiBold, 700 is reserved
  // for `black` (badges, counters) so emphasis remains crisp and minimal.
  bold: face('IBMPlexMono_600SemiBold', MONO_FB),
  black: face('IBMPlexMono_700Bold', MONO_FB),
};

/**
 * Type scale tuned for a monospace body: mono glyphs are ~0.6em wide (wider than a
 * proportional sans), so body sizes are ~7% smaller with neutral/negative tracking.
 * Display sizes (Space Grotesk) use tight negative tracking.
 */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: colors.text },
  h1: { fontFamily: fonts.display, fontSize: 29, lineHeight: 34, letterSpacing: -0.9, color: colors.text },
  h2: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, letterSpacing: -0.6, color: colors.text },
  h3: { fontFamily: fonts.displaySemi, fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, letterSpacing: -0.2, color: colors.text },
  bodyMuted: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, letterSpacing: -0.2, color: colors.textMuted },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, letterSpacing: -0.2, color: colors.text },
  small: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, letterSpacing: -0.1, color: colors.textMuted },
  caption: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: colors.textFaint,
  },
  number: { fontFamily: fonts.bold, fontSize: 25, lineHeight: 30, letterSpacing: -1, color: colors.gold },
  accent: { fontFamily: fonts.displayItalic, fontSize: 16, lineHeight: 22, letterSpacing: -0.2, color: colors.gold },
} as const;

export const shadow = Platform.select({
  web: { boxShadow: '0 10px 30px rgba(0,0,0,0.45)' } as object,
  default: {
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
});

/** Height reserved at the bottom of scroll views so content clears the floating tab bar. */
export const TAB_BAR_CLEARANCE = 176; // tab bar + wallet dock above it
