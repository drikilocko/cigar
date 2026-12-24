import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

/**
 * Web-only root HTML (static export). Kept minimal for FCP/LCP:
 * dark background from the first byte (no white flash), PWA metadata, and a
 * pure-CSS brand splash painted underneath #root until the app renders over it.
 */
const FONTS = [
  'IBMPlexMono_400Regular',
  'IBMPlexMono_400Regular_Italic',
  'IBMPlexMono_500Medium',
  'IBMPlexMono_600SemiBold',
  'IBMPlexMono_700Bold',
  'SpaceGrotesk_600SemiBold',
  'SpaceGrotesk_700Bold',
];
// Self-hosted latin-subset WOFF2 (~13 KB each vs ~100 KB TTF). `swap` = text paints
// immediately with a fallback font, never invisible while a font downloads.
const FONT_FACES = FONTS.map(
  (f) => `@font-face{font-family:"${f}";src:url("/fonts/${f}.woff2") format("woff2");font-display:swap}`,
).join('');
// Only the two faces visible above the fold on first paint are preloaded.
const PRELOAD_FONTS = ['IBMPlexMono_400Regular', 'SpaceGrotesk_700Bold'];

const CRITICAL_CSS = `
html,body{background:#000000;color:#F6ECDF;margin:0;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;overscroll-behavior:none}
#boot{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:#000 radial-gradient(60% 45% at 50% 42%,rgba(230,186,108,.16),transparent 70%);transition:opacity .45s cubic-bezier(.2,.8,.2,1),visibility .45s}
#boot.gone{opacity:0;visibility:hidden}
#boot b{font:700 34px/1 SpaceGrotesk_700Bold,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:-1px;color:#E6BA6C;animation:bootIn .7s cubic-bezier(.2,.8,.2,1) both}
#boot i{display:block;width:120px;height:3px;border-radius:3px;background:rgba(230,186,108,.18);overflow:hidden;position:relative}
#boot i::after{content:"";position:absolute;inset:0;width:40%;border-radius:3px;background:#E6BA6C;animation:bootBar 1.1s cubic-bezier(.4,0,.2,1) infinite}
@keyframes bootIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes bootBar{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){#boot b,#boot i::after{animation:none}}
html,body{height:100%;overflow:hidden}
body{position:fixed;inset:0;width:100%}
#root{position:fixed;inset:0;z-index:1;overflow:hidden;overscroll-behavior:none}
input,textarea,select{font-size:16px}
@media (pointer:coarse){input,textarea,select{font-size:16px!important}}
html{touch-action:manipulation}
*{overscroll-behavior-x:none}
*{scrollbar-width:none}*::-webkit-scrollbar{width:0;height:0}
@supports (corner-shape:superellipse(1.6)){*{corner-shape:superellipse(1.6)}}
${FONT_FACES}
`;

export default function Root({ children }: PropsWithChildren) {
  // SDK 58: scripts, CSS, favicon and metadata arrive through the server document context.
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="fr" style={{ backgroundColor: '#000000' }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="description" content="Sea Cave — votre cave à cigares, vos humidors et votre journal de dégustation." />
        <meta name="theme-color" content="#000000" />
        <meta name="color-scheme" content="dark" />

        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Sea Cave" />
        <meta name="application-name" content="Sea Cave" />
        <meta name="format-detection" content="telephone=no" />

        {PRELOAD_FONTS.map((f) => (
          <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="" />
        ))}
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />
        {headNodes}
      </head>
      <body {...bodyAttributes} style={{ backgroundColor: '#000000' }}>
        {children}
        {/* Branded preloader, painted with the HTML (no JS): stays until the app is ready, then fades. */}
        <div id="boot" aria-hidden="true">
          <b>Sea Cave</b>
          <i />
        </div>
        {bodyNodes}
      </body>
    </html>
  );
}
