import { memo } from 'react';

import { colors, wrapperColors } from '@/theme';
import type { WrapperShade } from '@/types';

/**
 * Web: the same cigar drawing, but as a static SVG data-URI <img>.
 * react-native-svg on web re-processes every SVG node in JS on each render; an <img>
 * is one DOM node, decoded once by the browser and cached — much cheaper in long lists.
 */
const cache = new Map<string, string>();

function uri(base: string, band: string) {
  const key = `${base}|${band}`;
  let u = cache.get(key);
  if (!u) {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 44">` +
      `<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/>` +
      `<stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>` +
      `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/>` +
      `<stop offset=".5" stop-color="${band}"/><stop offset="1" stop-color="#7a5a1d"/></linearGradient></defs>` +
      `<rect x="4" y="6" width="200" height="32" rx="16" fill="${base}"/>` +
      `<rect x="4" y="6" width="200" height="32" rx="16" fill="url(#b)"/>` +
      `<path d="M30 9 C60 14, 90 6, 120 12 S170 10, 196 14" stroke="#000" stroke-opacity=".15" fill="none"/>` +
      `<rect x="150" y="5" width="26" height="34" rx="3" fill="url(#g)"/>` +
      `<circle cx="163" cy="22" r="6" fill="#5a1414" stroke="#fff3cf" stroke-width="1"/>` +
      `<rect x="198" y="10" width="14" height="24" rx="3" fill="#3a2b22"/>` +
      `<rect x="210" y="12" width="6" height="20" rx="2" fill="#a24a26" opacity=".85"/></svg>`;
    u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    cache.set(key, u);
  }
  return u;
}

export const CigarArt = memo(function CigarArt({
  shade,
  band = colors.gold,
  width = 220,
}: {
  shade: WrapperShade;
  band?: string;
  width?: number;
}) {
  const base = wrapperColors[shade] ?? '#8A522C';
  return (
    <img
      src={uri(base, band)}
      width={width}
      height={width * 0.2}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      style={{ display: 'block', flexShrink: 0, pointerEvents: 'none', userSelect: 'none' }}
    />
  );
});
