import { chartLine, sparklinePoints } from '@saldo/ui';
import styles from './Sparkline.module.css';

/**
 * The account sparkline (§6.10, redesign 3.4 `spark`): eight month-end balances, no axis — a shape, not a chart to
 * read values off of. Drawn at its own size, with a dot on the last month. `tone` is the colour of the line:
 * muted on a row, ink on the net worth, `over` for a balance below zero.
 */
export function Sparkline({
  series,
  width = 240,
  height = 48,
  tone = 'muted',
}: {
  series: readonly number[];
  width?: number;
  height?: number;
  tone?: 'muted' | 'ink' | 'over';
}) {
  if (series.length < 2) return null;
  const points = sparklinePoints(series, width, height);
  const [x, y] = (points.split(' ').at(-1) ?? '0,0').split(',').map(Number);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={`${styles.chart} ${styles[tone]}`}
      aria-hidden="true"
    >
      <polyline
        points={points}
        className={styles.line}
        strokeWidth={chartLine.sparklineStroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={x} cy={y} r={2.2} className={styles.dot} />
    </svg>
  );
}
