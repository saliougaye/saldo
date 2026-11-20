/** Room above the tallest mark, so a tick or a label never touches the top edge. */
const HEADROOM = 1.08;

/** The largest 1, 2 or 5 × 10^k at or under `max`: the one labelled gridline («2000 €»). */
export function niceTick(max: number): number {
  if (max <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  for (const step of [5, 2, 1]) {
    if (step * magnitude <= max) return step * magnitude;
  }
  return magnitude;
}

export interface PeriodBarInput {
  key: string;
  /** Spent in the period (or what is left, in «Restano»). Null for a future period: only its forecast shows. */
  value: number | null;
  /** The green income tick; null when the period had no income. */
  tick: number | null;
  /** The current or a future period: the estimate and its min–max range. */
  forecast: { value: number; low: number; high: number } | null;
}

export interface PeriodBarColumn {
  key: string;
  /** The slot's centre: where the label and the tooltip anchor. */
  center: number;
  x: number;
  width: number;
  bar: { y: number; height: number } | null;
  tickY: number | null;
  /** The dashed box from 0 to the estimate, and the whisker from low to high. */
  forecast: { y: number; height: number; lowY: number; highY: number } | null;
}

export interface PeriodBarsGeometry {
  scaleMax: number;
  tick: { value: number; y: number };
  usualY: number | null;
  columns: PeriodBarColumn[];
}

/**
 * «Periodi» (docs/redesign.md 2.7): one slot per period, the bar at `barRatio` of the slot, from the zero
 * baseline at `height`. Every mark shares one scale (one axis), so a tick, the usual line and a forecast are
 * comparable with the bars.
 */
export function periodBarsGeometry({
  periods,
  usual,
  width,
  height,
  barRatio = 0.6,
}: {
  periods: readonly PeriodBarInput[];
  usual: number | null;
  width: number;
  height: number;
  barRatio?: number;
}): PeriodBarsGeometry {
  const values = periods.flatMap((period) => [
    period.value ?? 0,
    period.tick ?? 0,
    period.forecast?.high ?? 0,
    period.forecast?.value ?? 0,
  ]);
  const top = Math.max(1, usual ?? 0, ...values) * HEADROOM;
  const y = (value: number) => height - (Math.max(0, value) / top) * height;
  const slot = periods.length === 0 ? width : width / periods.length;
  const barWidth = slot * barRatio;
  const columns = periods.map((period, index): PeriodBarColumn => {
    const center = slot * index + slot / 2;
    const forecast = period.forecast;
    return {
      key: period.key,
      center,
      x: center - barWidth / 2,
      width: barWidth,
      bar: period.value === null ? null : { y: y(period.value), height: height - y(period.value) },
      tickY: period.tick === null ? null : y(period.tick),
      forecast:
        forecast === null
          ? null
          : {
              y: y(forecast.value),
              height: height - y(forecast.value),
              lowY: y(forecast.low),
              highY: y(forecast.high),
            },
    };
  });
  const tickValue = niceTick(top);
  return {
    scaleMax: top,
    tick: { value: tickValue, y: y(tickValue) },
    usualY: usual === null ? null : y(usual),
    columns,
  };
}

/** A bar with rounded top corners and a square base on the baseline (`dataviz`: rounded data-ends). */
export function roundedTop(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  const r = Math.min(radius, width / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
}
