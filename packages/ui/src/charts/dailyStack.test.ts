import { describe, expect, it } from 'vitest';
import { dailyStackGeometry } from './dailyStack';

const day = (key: string, ...values: number[]) => ({
  key,
  segments: values.map((value, index) => ({ key: `c${index}`, value })),
});

describe('dailyStackGeometry', () => {
  it('stacks the segments from the baseline up, with a 2 px gap between them', () => {
    const geometry = dailyStackGeometry({
      days: [day('d1', 60, 40)],
      width: 100,
      height: 100,
      segmentGap: 2,
    });
    const [column] = geometry.columns;
    const [bottom, top] = column?.segments ?? [];
    expect(bottom?.y).toBeCloseTo(100 - (bottom?.height ?? 0));
    expect((bottom?.y ?? 0) - ((top?.y ?? 0) + (top?.height ?? 0))).toBeCloseTo(2);
  });

  it('cuts a day far above the others and scales the rest to the second highest', () => {
    const geometry = dailyStackGeometry({
      days: [day('rent', 689), day('a', 60), day('b', 90), day('c', 20)],
      width: 400,
      height: 100,
    });
    expect(geometry.cut).toBe(true);
    expect(geometry.scaleMax).toBeCloseTo(90 * 1.25);
    const rent = geometry.columns[0];
    expect(rent?.cut).toBe(true);
    expect(rent?.total).toBe(689);
    // The cut bar fills the plot, the others keep their true proportions to each other.
    const height = (rent?.segments ?? []).reduce((sum, segment) => sum + segment.height, 0);
    expect(height).toBeCloseTo(100, 0);
    expect(geometry.columns[2]?.cut).toBe(false);
  });

  it('does not cut when the largest day is not far above the next', () => {
    const geometry = dailyStackGeometry({
      days: [day('a', 100), day('b', 60)],
      width: 200,
      height: 100,
    });
    expect(geometry.cut).toBe(false);
    expect(geometry.columns.every((column) => !column.cut)).toBe(true);
  });

  it('keeps empty days as a slot without segments', () => {
    const geometry = dailyStackGeometry({
      days: [day('a'), day('b', 10)],
      width: 200,
      height: 100,
    });
    expect(geometry.columns[0]?.segments).toEqual([]);
    expect(geometry.columns[1]?.x).toBeGreaterThan(geometry.columns[0]?.x ?? 0);
  });
});
