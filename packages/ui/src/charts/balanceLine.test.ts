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

  it('keeps the tick step at one major unit at least, so no two labels read the same (review 3.4)', () => {
    // 5 000,00 … 5 000,40: the labels are whole units, so one tick, not three reading «5 000».
    const near = balanceLineGeometry({
      series: [500000, 500040],
      width: 200,
      height: 100,
      minorDigits: 2,
    });
    expect(near.ticks.map((tick) => tick.value)).toEqual([500000]);
    // Yen has no minor unit: one yen is the floor.
    const yen = balanceLineGeometry({
      series: [100, 101],
      width: 200,
      height: 100,
      minorDigits: 0,
    });
    expect(yen.ticks.map((tick) => tick.value)).toEqual([100, 101]);
  });

  it('builds integer ticks for a range under three minor units, with no float drift', () => {
    const tiny = balanceLineGeometry({ series: [100, 101], width: 200, height: 100 });
    expect(tiny.ticks.map((tick) => tick.value)).toEqual([100]);
    for (const tick of tiny.ticks) expect(Number.isInteger(tick.value)).toBe(true);
  });

  it('puts ticks on a flat line, an all-negative line and a single point', () => {
    const flat = balanceLineGeometry({ series: [5000, 5000], width: 200, height: 100 });
    expect(flat.ticks.map((tick) => tick.value)).toEqual([4500, 5000, 5500]);
    const owed = balanceLineGeometry({ series: [-300, -100], width: 200, height: 100 });
    expect(owed.ticks.map((tick) => tick.value)).toEqual([-300, -200, -100]);
    const one = balanceLineGeometry({ series: [5000], width: 200, height: 100 });
    expect(one.points).toEqual([{ x: 119, y: 44 }]);
    expect(one.ticks.map((tick) => tick.value)).toEqual([4500, 5000, 5500]);
    expect(
      Object.is(
        balanceLineGeometry({ series: [-20, 20], width: 200, height: 100 }).ticks[0]?.value,
        0,
      ),
    ).toBe(true);
  });
});
