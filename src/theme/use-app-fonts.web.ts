/**
 * Web: fonts are declared in src/app/+html.tsx as self-hosted, latin-subset WOFF2
 * (public/fonts, ~36 KB each instead of ~340 KB TTF) with `font-display: swap`,
 * so text paints immediately with a fallback and never waits on a font download.
 */
export function useAppFonts(): boolean {
  return true;
}
