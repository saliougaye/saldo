/** A day this many times the second highest would flatten the month: it is cut (docs/redesign.md 2.7). */
export const CUT_RATIO = 2.5;
/** With a cut, the scale goes this far above the second highest day. */
const CUT_HEADROOM = 1.25;
const HEADROOM = 1.08;

export interface DailyStackInput {
  key: string;
  /** Bottom to top, in the order the legend lists the categories. */
  segments: readonly { key: string; value: number }[];
}

export interface DailyStackColumn {
  key: string;
  x: number;
  width: number;
  center: number;
  total: number;
  /** True when the day is above the scale: the renderer draws a break near its top. */
  cut: boolean;
  segments: { key: string; y: number; height: number }[];
}

/**
 * «Giorno per giorno» on the desktop: one slot per day of the period, its expenses stacked by category. When one
 * day (the rent) is far above every other, the scale follows the second highest day and that day is cut, so the
 * other days stay readable. A 2 px surface gap separates stacked segments (`dataviz`).
 */
export function dailyStackGeometry({
  days,
  width,
  height,
  barRatio = 0.6,
  segmentGap = 2,
}: {
  days: readonly DailyStackInput[];
  width: number;
  height: number;
  barRatio?: number;
  segmentGap?: number;
}): { scaleMax: number; cut: boolean; columns: DailyStackColumn[] } {
  const totals = days.map((entry) =>
    entry.segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0),
  );
  const sorted = [...totals].sort((a, b) => b - a);
  const highest = sorted[0] ?? 0;
  const second = sorted[1] ?? 0;
  const cut = second > 0 && highest > second * CUT_RATIO;
  const scaleMax = Math.max(1, cut ? second * CUT_HEADROOM : highest * HEADROOM);
  const slot = days.length === 0 ? width : width / days.length;
  const barWidth = slot * barRatio;

  const columns = days.map((entry, index): DailyStackColumn => {
    const total = totals[index] ?? 0;
    const isCut = total > scaleMax;
    // A cut day fills the plot: its segments keep their shares of it.
    const scale = isCut ? height / total : height / scaleMax;
    const live = entry.segments.filter((segment) => segment.value > 0);
    let bottom = height;
    const segments = live.map((segment, position) => {
      const gap = position === 0 ? 0 : segmentGap;
      const raw = segment.value * scale;
      const drawn = Math.max(0, raw - gap);
      const y = bottom - gap - drawn;
      bottom = y;
      return { key: segment.key, y, height: drawn };
    });
    const center = slot * index + slot / 2;
    return {
      key: entry.key,
      x: center - barWidth / 2,
      width: barWidth,
      center,
      total,
      cut: isCut,
      segments,
    };
  });
  return { scaleMax, cut, columns };
}
