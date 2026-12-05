import { describe, expect, it } from 'vitest';
import { balanceLineGeometry } from './balanceLine';

describe('balanceLineGeometry', () => {
  it('pads the scale, puts round gridlines in it, and spreads the months over the plot', () => {
    const line = balanceLineGeometry({
      series: [100000, 120000, 110000],
      width: 200,
      height: 100,
      gutter: 40,
    });
    expect(line.plot).toEqual({ left: 40, right: 192, top: 10, bottom: 78 });
    expect([line.min, line.max]).toEqual([97000, 123000]);
    expect(line.ticks.map((tick) => tick.value)).toEqual([100000, 110000, 120000]);
    expect(line.ticks[1]?.y).toBeCloseTo(44);
    expect(line.points.map((point) => point.x)).toEqual([40, 116, 192]);
    expect(line.points[0]?.y).toBeCloseTo(70.154, 2);
    expect(line.line).toBe('M40.0 70.2L116.0 17.8L192.0 44.0');
    expect(line.area).toBe('M40.0 70.2L116.0 17.8L192.0 44.0L192.0 78.0L40.0 78.0Z');
    expect(line.bands).toEqual([
      { x: 2, width: 76 },
      { x: 78, width: 76 },
      { x: 154, width: 76 },
    ]);
  });

  it('keeps zero as the floor of a positive line, and goes below zero for a negative one', () => {
    expect(balanceLineGeometry({ series: [0, 1000], width: 200, height: 100 }).min).toBe(0);
    const owed = balanceLineGeometry({ series: [-5000, -2000], width: 200, height: 100 });
    expect([owed.min, owed.max]).toEqual([-5450, -1550]);
    expect(owed.ticks.map((tick) => tick.value)).toEqual([-4000, -2000]);
  });

  it('gives a flat line and an empty series a usable scale', () => {
    expect(balanceLineGeometry({ series: [5000, 5000], width: 200, height: 100 })).toMatchObject({
      min: 4500,
      max: 5500,
    });
    expect(balanceLineGeometry({ series: [0, 0], width: 200, height: 100 })).toMatchObject({
      min: 0,
      max: 1000,
    });
    expect(balanceLineGeometry({ series: [], width: 200, height: 100 })).toMatchObject({
      points: [],
      line: '',
      bands: [],
    });
  });
});
