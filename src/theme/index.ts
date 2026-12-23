/**
 * Vitola design system.
 * Dark "humidor" palette: deep tobacco-charcoal surfaces, warm gold accent,
 * serif display type (Playfair Display) + clean sans body (Inter).
 */
import { Platform } from 'react-native';

export const colors = {
  // Espresso-black base with warm undertones (not neutral grey)
  bg: '#0F0B08',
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

export const fonts = {
  // Fraunces: soft, characterful modern serif (titles, numbers). Italic = signature accent.
  display: 'Fraunces_700Bold',
  displaySemi: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_600SemiBold_Italic',
  // Manrope: precise geometric sans for UI.
  body: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  black: 'Manrope_800ExtraBold',
} as const;

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.8, color: colors.text },
  h1: { fontFamily: fonts.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.6, color: colors.text },
  h2: { fontFamily: fonts.display, fontSize: 23, lineHeight: 28, letterSpacing: -0.4, color: colors.text },
  h3: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 23, letterSpacing: -0.2, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.text },
  bodyMuted: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.textMuted },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, letterSpacing: -0.1, color: colors.text },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  caption: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 1.6,
    textTransform: 'uppercase' as const,
    color: colors.textFaint,
  },
  number: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, color: colors.gold },
  accent: { fontFamily: fonts.displayItalic, fontSize: 18, lineHeight: 23, color: colors.gold },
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
export const TAB_BAR_CLEARANCE = 120;
