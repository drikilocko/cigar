import { memo, useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { colors, wrapperColors } from '@/theme';
import type { WrapperShade } from '@/types';

/** Vector cigar illustration tinted by wrapper shade — used when there is no photo. */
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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bodyId = `body${uid}`;
  const bandId = `band${uid}`;
  const h = width * 0.2;
  return (
    <Svg width={width} height={h} viewBox="0 0 220 44">
      <Defs>
        <LinearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <Stop offset="0.45" stopColor={base} stopOpacity="1" />
          <Stop offset="1" stopColor="#000000" stopOpacity="0.45" />
        </LinearGradient>
        <LinearGradient id={bandId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff3cf" />
          <Stop offset="0.5" stopColor={band} />
          <Stop offset="1" stopColor="#7a5a1d" />
        </LinearGradient>
      </Defs>
      <Rect x="4" y="6" width="200" height="32" rx="16" fill={base} />
      <Rect x="4" y="6" width="200" height="32" rx="16" fill={`url(#${bodyId})`} />
      <Path d="M30 9 C60 14, 90 6, 120 12 S170 10, 196 14" stroke="#000" strokeOpacity="0.15" fill="none" />
      <Rect x="150" y="5" width="26" height="34" rx="3" fill={`url(#${bandId})`} />
      <Circle cx="163" cy="22" r="6" fill="#5a1414" stroke="#fff3cf" strokeWidth="1" />
      <Rect x="198" y="10" width="14" height="24" rx="3" fill="#3a2b22" />
      <Rect x="210" y="12" width="6" height="20" rx="2" fill="#a24a26" opacity="0.85" />
    </Svg>
  );
});
