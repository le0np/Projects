export interface RingArrow {
  x: number;
  y: number;
  angle: number;
}

/** Clip coordinates before perspective division. Dividing by negative w would
 * mirror a target behind the rider onto the wrong side of the screen. */
export function ringArrow(clip: { x: number; y: number; w: number }, width: number, height: number): RingArrow | null {
  const { x, y, w } = clip;
  if (w > 0 && Math.abs(x) <= w && Math.abs(y) <= w) return null;
  const cx = width / 2, cy = height / 2;
  // A target exactly behind has two equally short turns. Prefer right.
  const dx = Math.abs(x) + Math.abs(y) < 1e-6 ? 1 : x * cx;
  const dy = -y * cy;
  const side = Math.max(1, cx - 40);
  const vertical = Math.max(1, cy - 96);
  const t = Math.min(side / Math.abs(dx), vertical / Math.abs(dy));
  const left = cx + t * dx;
  // Keep the upper left clear of the health, class and mount panels.
  const top = left < 380 ? Math.min(cy, 194) : 0;
  return { x: left, y: Math.max(top, cy + t * dy), angle: Math.atan2(dy, dx) };
}
