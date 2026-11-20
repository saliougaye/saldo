import { describe, expect, it } from 'vitest';
import { niceTick, periodBarsGeometry } from './periodBars';

describe('niceTick', () => {
  it('is the largest 1, 2 or 5 × 10^k that fits under the scale', () => {
    expect(niceTick(2500)).toBe(2000);
    expect(niceTick(1999)).toBe(1000);
    expect(niceTick(600)).toBe(500);
    expect(niceTick(0)).toBe(0);
  });
});

describe('periodBarsGeometry', () => {
  const base = { width: 600, height: 100, usual: 1600 };

  it('anchors every bar to the zero baseline at the bottom', () => {
    const geometry = periodBarsGeometry({
      ...base,
      periods: [
        { key: 'a', value: 1000, tick: 2000, forecast: null },
        { key: 'b', value: 500, tick: null, forecast: null },
      ],
    });
    for (const column of geometry.columns) {
      if (column.bar === null) continue;
      expect(column.bar.y + column.bar.height).toBeCloseTo(100);
    }
    expect(geometry.columns[0]?.bar?.height).toBeCloseTo(
      2 * (geometry.columns[1]?.bar?.height ?? 0),
    );
  });

  it('keeps the income tick, the usual line and the forecast range inside the plot', () => {
    const geometry = periodBarsGeometry({
      ...base,
      periods: [
        { key: 'now', value: 1500, tick: 2310, forecast: { value: 2058, low: 1900, high: 2300 } },
        { key: 'next', value: null, tick: null, forecast: { value: 1600, low: 1500, high: 1750 } },
      ],
    });
    const [now, next] = geometry.columns;
    expect(now?.tickY).toBeGreaterThanOrEqual(0);
    expect(now?.forecast?.highY).toBeGreaterThanOrEqual(0);
    expect(now?.forecast?.lowY).toBeGreaterThan(now?.forecast?.highY ?? 0);
    expect(next?.bar).toBeNull();
    expect(next?.forecast?.height).toBeGreaterThan(0);
    expect(geometry.usualY).toBeGreaterThan(0);
    expect(geometry.tick.value).toBe(2000);
  });

  it('spreads the columns over the width with equal slots', () => {
    const geometry = periodBarsGeometry({
      ...base,
      usual: null,
      periods: ['a', 'b', 'c'].map((key) => ({ key, value: 100, tick: null, forecast: null })),
    });
    expect(geometry.columns.map((column) => column.center)).toEqual([100, 300, 500]);
    expect(geometry.usualY).toBeNull();
  });

  it('draws nothing tall for an empty history', () => {
    const geometry = periodBarsGeometry({
      ...base,
      usual: null,
      periods: [{ key: 'a', value: 0, tick: null, forecast: null }],
    });
    expect(geometry.columns[0]?.bar?.height).toBe(0);
  });
});
