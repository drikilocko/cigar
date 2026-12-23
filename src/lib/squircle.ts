/**
 * iPhone-style "continuous corner" (squircle) outline as an SVG path.
 *
 * A CSS border-radius is a quarter circle: the curvature jumps abruptly where the
 * straight edge meets the arc. Apple's corners ease into the curve (the same shape
 * as the iPhone screen and app icons). This is the corner-smoothing construction
 * used by design tools (smoothing 0.6 ≈ iOS).
 *
 * Used on web for the device frame (clip-path: path(...)). On native, React Native
 * gets the real thing with `borderCurve: 'continuous'`.
 */
export function squirclePath(width: number, height: number, cornerRadius: number, smoothing = 0.6): string {
  const budget = Math.min(width, height) / 2;
  const r = Math.min(cornerRadius, budget);
  let s = smoothing;
  let p = (1 + s) * r;
  // Not enough room for full smoothing: shrink it rather than distort the radius.
  if (p > budget) {
    s = Math.max(0, budget / r - 1);
    p = Math.min(p, budget);
  }
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const arcMeasure = 90 * (1 - s);
  const arc = Math.sin(rad(arcMeasure / 2)) * r * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p3p4 = r * Math.tan(rad(alpha / 2));
  const beta = 45 * s;
  const c = p3p4 * Math.cos(rad(beta));
  const d = c * Math.tan(rad(beta));
  const b = (p - arc - c - d) / 3;
  const a = 2 * b;
  const ab = a + b;
  const abc = a + b + c;
  const bc = b + c;
  const f = (n: number) => Number(n.toFixed(3));
  const A = `a ${f(r)} ${f(r)} 0 0 1`;

  return [
    `M ${f(width - p)} 0`,
    // top-right
    `c ${f(a)} 0 ${f(ab)} 0 ${f(abc)} ${f(d)}`,
    `${A} ${f(arc)} ${f(arc)}`,
    `c ${f(d)} ${f(c)} ${f(d)} ${f(bc)} ${f(d)} ${f(abc)}`,
    `L ${f(width)} ${f(height - p)}`,
    // bottom-right
    `c 0 ${f(a)} 0 ${f(ab)} ${f(-d)} ${f(abc)}`,
    `${A} ${f(-arc)} ${f(arc)}`,
    `c ${f(-c)} ${f(d)} ${f(-bc)} ${f(d)} ${f(-abc)} ${f(d)}`,
    `L ${f(p)} ${f(height)}`,
    // bottom-left
    `c ${f(-a)} 0 ${f(-ab)} 0 ${f(-abc)} ${f(-d)}`,
    `${A} ${f(-arc)} ${f(-arc)}`,
    `c ${f(-d)} ${f(-c)} ${f(-d)} ${f(-bc)} ${f(-d)} ${f(-abc)}`,
    `L 0 ${f(p)}`,
    // top-left
    `c 0 ${f(-a)} 0 ${f(-ab)} ${f(d)} ${f(-abc)}`,
    `${A} ${f(arc)} ${f(-arc)}`,
    `c ${f(c)} ${f(-d)} ${f(bc)} ${f(-d)} ${f(abc)} ${f(-d)}`,
    'Z',
  ].join(' ');
}
