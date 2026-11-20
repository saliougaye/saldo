export interface DonutArc {
  key: string;
  /** Radians, 0 at the top, clockwise. */
  start: number;
  end: number;
  /** An SVG path of the annular sector; draw it with `fill-rule="evenodd"` (the full ring needs it). */
  path: string;
  /** Where a tooltip anchors: the middle of the arc, on the mid radius. */
  anchor: { x: number; y: number };
}

const TAU = Math.PI * 2;
const round = (value: number) => Math.round(value * 100) / 100;

function point(cx: number, cy: number, radius: number, angle: number): string {
  return `${round(cx + radius * Math.sin(angle))},${round(cy - radius * Math.cos(angle))}`;
}

function sector(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  start: number,
  end: number,
): string {
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M${point(cx, cy, outer, start)}`,
    `A${outer},${outer} 0 ${large} 1 ${point(cx, cy, outer, end)}`,
    `L${point(cx, cy, inner, end)}`,
    `A${inner},${inner} 0 ${large} 0 ${point(cx, cy, inner, start)}`,
    'Z',
  ].join(' ');
}

function ring(cx: number, cy: number, outer: number, inner: number): string {
  const half = (radius: number, sweep: 0 | 1) =>
    `M${point(cx, cy, radius, 0)} A${radius},${radius} 0 1 ${sweep} ${point(cx, cy, radius, Math.PI)} A${radius},${radius} 0 1 ${sweep} ${point(cx, cy, radius, 0)} Z`;
  return `${half(outer, 1)} ${half(inner, 0)}`;
}

/**
 * «Dove sono andati» (docs/redesign.md 2.7): the slices in the order given (the caller passes the folded
 * categories, «Altre» last), from the top, clockwise, with a `gap`-pixel surface gap between slices on the mid
 * radius (`dataviz`: 2 px).
 */
export function donutArcs(
  items: readonly { key: string; value: number }[],
  {
    cx,
    cy,
    outer,
    inner,
    gap,
  }: { cx: number; cy: number; outer: number; inner: number; gap: number },
): DonutArc[] {
  const live = items.filter((item) => item.value > 0);
  const total = live.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return [];
  const mid = (outer + inner) / 2;
  const anchorAt = (angle: number) => {
    const [x = '0', y = '0'] = point(cx, cy, mid, angle).split(',');
    return { x: Number(x), y: Number(y) };
  };
  const first = live[0];
  if (live.length === 1 && first !== undefined) {
    return [
      {
        key: first.key,
        start: 0,
        end: TAU,
        path: ring(cx, cy, outer, inner),
        anchor: anchorAt(Math.PI),
      },
    ];
  }
  const half = gap / mid / 2;
  const arcs: DonutArc[] = [];
  let at = 0;
  for (const item of live) {
    const sweep = (item.value / total) * TAU;
    const start = at + half;
    const end = at + sweep - half;
    at += sweep;
    if (end <= start) continue;
    arcs.push({
      key: item.key,
      start,
      end,
      path: sector(cx, cy, outer, inner, start, end),
      anchor: anchorAt((start + end) / 2),
    });
  }
  return arcs;
}
