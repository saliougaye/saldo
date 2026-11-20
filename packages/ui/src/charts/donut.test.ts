import { describe, expect, it } from 'vitest';
import { donutArcs } from './donut';

const size = { cx: 50, cy: 50, outer: 50, inner: 32 };

describe('donutArcs', () => {
  it('starts at the top and goes clockwise, in the input order', () => {
    const arcs = donutArcs(
      [
        { key: 'a', value: 1 },
        { key: 'b', value: 3 },
      ],
      { ...size, gap: 0 },
    );
    expect(arcs[0]?.start).toBeCloseTo(0);
    expect(arcs[0]?.end).toBeCloseTo(Math.PI / 2);
    expect(arcs[1]?.end).toBeCloseTo(Math.PI * 2);
  });

  it('leaves a gap of `gap` pixels between slices, measured on the mid radius', () => {
    const arcs = donutArcs(
      [
        { key: 'a', value: 1 },
        { key: 'b', value: 1 },
      ],
      { ...size, gap: 2 },
    );
    const mid = (size.outer + size.inner) / 2;
    const between = (arcs[1]?.start ?? 0) - (arcs[0]?.end ?? 0);
    expect(between * mid).toBeCloseTo(2);
  });

  it('draws one value as a full ring, with no gap', () => {
    const [arc] = donutArcs([{ key: 'a', value: 7 }], { ...size, gap: 2 });
    expect(arc?.start).toBe(0);
    expect(arc?.end).toBeCloseTo(Math.PI * 2);
    expect(arc?.path).toContain('A');
  });

  it('skips a slice too thin to see after the gap, but keeps the others in place', () => {
    const arcs = donutArcs(
      [
        { key: 'big', value: 1000 },
        { key: 'tiny', value: 0.001 },
        { key: 'b', value: 1000 },
      ],
      { ...size, gap: 2 },
    );
    expect(arcs.map((arc) => arc.key)).toEqual(['big', 'b']);
  });

  it('answers nothing for an empty total', () => {
    expect(donutArcs([{ key: 'a', value: 0 }], { ...size, gap: 2 })).toEqual([]);
  });
});
