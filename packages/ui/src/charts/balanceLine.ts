import type { MinorDigits } from '@saldo/core';
import type { Point } from './polyline';

/** The room around the plot of the 8-month line (mockup `conti.js` `lineChart`). */
export const BALANCE_LINE_PADDING = { right: 8, top: 10, bottom: 22 } as const;
/** The left gutter that holds the axis labels. */
export const BALANCE_LINE_GUTTER = 46;

export interface BalanceLineGeometry {
  plot: { left: number; right: number; top: number; bottom: number };
  /** The scale: `min` is on `plot.bottom`, `max` on `plot.top`. */
  min: number;
  max: number;
  /**
   * About three round values inside the scale, with their y, the lowest first. Integer minor units, one major unit
   * apart at least: the apps write the labels in whole units (`formatMajor`), so no two read the same.
   */
  ticks: { value: number; y: number }[];
  /** One point for each month, the oldest first. */
  points: Point[];
  /** SVG path `d` of the line. */
  line: string;
  /** SVG path `d` of the area under the line, closed on `plot.bottom`. */
  area: string;
  /** The hover or tap target of each month: a band centred on its point, as high as the chart. */
  bands: { x: number; width: number }[];
}

/**
 * The 8-month line of Conti (redesign 3.4): the net worth on the phone, «Ultimi 8 mesi» in a detail. The scale is
 * padded by 15 % of the range (10 % of the value for a flat line). Zero is the floor of a line that never goes
 * below it; a negative line (a card in debt) keeps its own floor.
 */
export function balanceLineGeometry(input: {
  series: readonly number[];
  width: number;
  height: number;
  gutter?: number;
  /** The currency's minor digits: the tick step is one major unit at least. Default 2. */
  minorDigits?: MinorDigits;
}): BalanceLineGeometry {
  const { series, width, height } = input;
  const plot = {
    left: input.gutter ?? BALANCE_LINE_GUTTER,
    right: width - BALANCE_LINE_PADDING.right,
    top: BALANCE_LINE_PADDING.top,
    bottom: height - BALANCE_LINE_PADDING.bottom,
  };
  if (series.length === 0) {
    return { plot, min: 0, max: 0, ticks: [], points: [], line: '', area: '', bands: [] };
  }
  const low = Math.min(...series);
  const high = Math.max(...series);
  const pad = (high - low) * 0.15 || Math.abs(high) * 0.1 || 1000;
  const min = low < 0 ? low - pad : Math.max(0, low - pad);
  const max = high + pad;
  const y = (value: number) =>
    plot.top + (1 - (value - min) / (max - min)) * (plot.bottom - plot.top);
  const inner = plot.right - plot.left;
  const step = series.length === 1 ? inner : inner / (series.length - 1);
  const x = (index: number) =>
    series.length === 1 ? plot.left + inner / 2 : plot.left + index * step;
  const points = series.map((value, index) => ({ x: x(index), y: y(value) }));

  // A round step for about three ticks, never under one major unit. Each tick is an integer multiple of the step,
  // computed on its own, so no float error builds up.
  const unit = 10 ** (input.minorDigits ?? 2);
  const raw = (max - min) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const round =
    [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= raw) ??
    10 * magnitude;
  const tickStep = Math.max(unit, round);
  const ticks: { value: number; y: number }[] = [];
  for (let k = Math.ceil(min / tickStep); k * tickStep <= max; k += 1) {
    // `+ 0` turns −0 into 0.
    const value = k * tickStep + 0;
    if (ticks.at(-1)?.value !== value) ticks.push({ value, y: y(value) });
  }

  const at = (point: Point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${at(point)}`).join('');
  const first = points[0];
  const last = points[points.length - 1];
  const bottom = plot.bottom.toFixed(1);
  const area =
    first === undefined || last === undefined
      ? ''
      : `${line}L${last.x.toFixed(1)} ${bottom}L${first.x.toFixed(1)} ${bottom}Z`;
  const bands = points.map((point) => ({ x: point.x - step / 2, width: step }));
  return { plot, min, max, ticks, points, line, area, bands };
}
