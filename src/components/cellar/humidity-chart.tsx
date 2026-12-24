import { memo, useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { T } from '@/components/ui';
import { colors, fonts } from '@/theme';
import type { HumidorReading } from '@/types';
import { lazyDateFormat } from '@/i18n/lang';

const H = 180;
const PAD = { top: 14, right: 12, bottom: 24, left: 34 };

/** Humidity line chart with the target band shaded. Readings must be sorted ascending by date. */
const TICK_FMT = lazyDateFormat({ day: 'numeric', month: 'short' });

function smoothLine(points: { x: number; y: number }[]) {
  if (points.length < 2) return points.length ? `M${points[0].x},${points[0].y}` : '';
  const dx = points.slice(0, -1).map((p, i) => points[i + 1].x - p.x);
  if (dx.some((n) => n <= 0)) return points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const slopes = points.slice(0, -1).map((p, i) => (points[i + 1].y - p.y) / dx[i]);
  const tangents = new Array<number>(points.length);
  tangents[0] = slopes[0];
  tangents[tangents.length - 1] = slopes[slopes.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before * after <= 0) {
      tangents[i] = 0;
    } else {
      const beforeWidth = dx[i - 1];
      const afterWidth = dx[i];
      const weight = (beforeWidth + afterWidth) / (beforeWidth / before + afterWidth / after);
      tangents[i] = weight;
    }
  }

  const segments = points.slice(0, -1).map((p, i) => {
    const end = points[i + 1];
    const width = dx[i] / 3;
    return `C${(p.x + width).toFixed(1)},${(p.y + tangents[i] * width).toFixed(1)} ${(end.x - width).toFixed(1)},${(end.y - tangents[i + 1] * width).toFixed(1)} ${end.x.toFixed(1)},${end.y.toFixed(1)}`;
  });
  return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} ${segments.join(' ')}`;
}

export const HumidityChart = memo(function HumidityChart({
  readings,
  min,
  max,
}: {
  readings: HumidorReading[];
  min: number;
  max: number;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));

  const geo = useMemo(() => {
    if (!w || readings.length === 0) return null;
    const values = readings.map((r) => r.humidity);
    const lo = Math.floor(Math.min(min - 3, ...values));
    const hi = Math.ceil(Math.max(max + 3, ...values));
    const innerW = w - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const t0 = new Date(readings[0].at).getTime();
    const t1 = new Date(readings[readings.length - 1].at).getTime();
    const span = Math.max(1, t1 - t0);
    const x = (at: string) =>
      readings.length === 1 ? PAD.left + innerW / 2 : PAD.left + ((new Date(at).getTime() - t0) / span) * innerW;
    const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * innerH;
    const pts = readings.map((r) => ({ x: x(r.at), y: y(r.humidity), ok: r.humidity >= min && r.humidity <= max }));
    const line = smoothLine(pts);
    const area = pts.length > 1 ? `${line} L${pts[pts.length - 1].x},${PAD.top + innerH} L${pts[0].x},${PAD.top + innerH} Z` : '';
    const ticks = [lo, Math.round((lo + hi) / 2), hi];
    return { pts, line, area, ticks, y, innerW, bandTop: y(max), bandBottom: y(min), t0, t1 };
  }, [w, readings, min, max]);

  const fmt = (ms: number) => TICK_FMT.format(new Date(ms));

  return (
    <View onLayout={onLayout} style={{ height: H, width: '100%' }}>
      {readings.length === 0 ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="small">Ajoutez des relevés pour voir l’évolution.</T>
        </View>
      ) : geo ? (
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="hfill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.gold} stopOpacity="0.28" />
              <Stop offset="1" stopColor={colors.gold} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect
            x={PAD.left}
            y={geo.bandTop}
            width={geo.innerW}
            height={Math.max(1, geo.bandBottom - geo.bandTop)}
            fill={colors.success}
            opacity={0.12}
          />
          {geo.ticks.map((t) => (
            <Line key={t} x1={PAD.left} x2={w - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke={colors.border} strokeDasharray="3,4" />
          ))}
          {geo.ticks.map((t) => (
            <SvgText key={`l${t}`} x={PAD.left - 6} y={geo.y(t) + 4} fill={colors.textFaint} fontSize={10} fontFamily={fonts.medium} textAnchor="end">
              {`${t}%`}
            </SvgText>
          ))}
          {geo.area ? <Path d={geo.area} fill="url(#hfill)" /> : null}
          <Path d={geo.line} stroke={colors.gold} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {geo.pts.map((p, i) => (
            <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill={p.ok ? colors.gold : colors.ember} stroke={colors.surface} strokeWidth={1.5} />
          ))}
          <SvgText x={PAD.left} y={H - 6} fill={colors.textFaint} fontSize={10} fontFamily={fonts.medium}>
            {fmt(geo.t0)}
          </SvgText>
          {geo.t1 !== geo.t0 && (
            <SvgText x={w - PAD.right} y={H - 6} fill={colors.textFaint} fontSize={10} fontFamily={fonts.medium} textAnchor="end">
              {fmt(geo.t1)}
            </SvgText>
          )}
        </Svg>
      ) : null}
    </View>
  );
});
