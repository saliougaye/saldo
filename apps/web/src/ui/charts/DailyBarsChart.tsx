'use client';

import { dailyStackGeometry, niceTick, roundedTop } from '@saldo/ui';
import { ChartLegend } from './ChartLegend';
import { ChartTable } from './ChartTable';
import { ChartTooltip, HitButton, HitRect, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

const MAX_W = 680;
const H = 190;
const PLOT_TOP = 24;
const PLOT_H = 140;
const LEFT = 64;

export interface DailyBarsDay {
  /** The LocalDate. */
  key: string;
  /** «27 ott», «30», «oggi»: the page decides which days carry a label ('' for none). */
  label: string;
  /** The tooltip's title: the whole date, «27 ottobre». */
  title: string;
  /** Today's label is drawn in bold. */
  today?: boolean;
  /** After today: no bar, the slot stays. */
  future: boolean;
  /** Bottom to top, in legend order. */
  segments: readonly { key: string; value: number }[];
}

export interface DailyBarsSeries {
  key: string;
  label: string;
  colour: string;
  /** With `onToggleSeries`: false keeps the legend item a plain label («Altre» is no category). */
  toggles?: boolean;
}

/**
 * «Giorno per giorno» on the desktop (docs/redesign.md 2.7): one slot per day of the period, its expenses stacked
 * by category. A day far above the others is cut: its bar fills the plot, it shows its total above it, and a
 * break crosses the bar.
 *
 * With `onSelectDay`, a past day with expenses is a button (`aria-pressed` on `selectedDay`); a day without
 * expenses opens nothing. With `onToggleSeries`, the legend items are buttons (`pressedSeries` is the chosen
 * one).
 */
export function DailyBarsChart({
  days,
  series,
  format,
  onSelectDay,
  selectedDay = null,
  onToggleSeries,
  pressedSeries = null,
  hideLegend = false,
  strings,
}: {
  days: readonly DailyBarsDay[];
  series: readonly DailyBarsSeries[];
  format: (minor: number) => string;
  onSelectDay?: (key: string) => void;
  selectedDay?: string | null;
  onToggleSeries?: (key: string) => void;
  pressedSeries?: string | null;
  hideLegend?: boolean;
  /** `hint` '' shows no hint; `legend` names the legend's buttons. */
  strings: { title: string; total: string; hint: string; legend?: string };
}) {
  const [plotRef, W] = useChartWidth(MAX_W);
  const INNER_W = W - LEFT;
  const geometry = dailyStackGeometry({
    days: days.map((day) => ({ key: day.key, segments: day.future ? [] : day.segments })),
    width: INNER_W,
    height: PLOT_H,
  });
  const { active, bind } = useChartHover();
  const y = (value: number) => PLOT_TOP + value;
  const colourOf = new Map(series.map((entry) => [entry.key, entry.colour]));
  const labelOf = new Map(series.map((entry) => [entry.key, entry.label]));
  const tick = niceTick(geometry.scaleMax);
  const tickY = PLOT_H - (tick / geometry.scaleMax) * PLOT_H;
  const slot = days.length === 0 ? INNER_W : INNER_W / days.length;
  const activeDay = days.find((day) => day.key === active?.key);
  const totalOf = (day: DailyBarsDay) =>
    day.segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  return (
    <div className={styles.chart}>
      {hideLegend ? null : (
        <ChartLegend
          items={series.map((entry) => ({
            key: entry.key,
            label: entry.label,
            colour: entry.colour,
            pressed: entry.key === pressedSeries,
            toggles: entry.toggles,
          }))}
          onToggle={onToggleSeries}
          label={strings.legend}
        />
      )}
      <div className={styles.plot} ref={plotRef}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${W} ${H}`}
          aria-hidden={onSelectDay !== undefined}
        >
          <title>{strings.title}</title>
          <g transform={`translate(${LEFT} 0)`}>
            {days.map((day, index) => {
              const column = geometry.columns[index];
              if (column === undefined || day.key !== selectedDay) return null;
              return (
                <rect
                  key={day.key}
                  className={styles.band}
                  x={column.center - slot / 2}
                  y={0}
                  width={slot}
                  height={H}
                  rx={4}
                />
              );
            })}
            <line className={styles.grid} x1={0} x2={INNER_W} y1={y(tickY)} y2={y(tickY)} />
            <line className={styles.grid} x1={0} x2={INNER_W} y1={y(PLOT_H)} y2={y(PLOT_H)} />
            {geometry.columns.map((column, index) => {
              const day = days[index];
              if (day === undefined) return null;
              const top = column.segments.length - 1;
              const highest = column.segments.reduce((min, s) => Math.min(min, s.y), PLOT_H);
              const anchorY = y(day.segments.some((s) => s.value > 0) ? highest : PLOT_H);
              const hit = bind({ key: day.key, x: LEFT + column.center, y: anchorY });
              return (
                <g key={column.key}>
                  {column.segments.map((segment, position) =>
                    segment.height <= 0 ? null : position === top ? (
                      <path
                        key={segment.key}
                        d={roundedTop(column.x, y(segment.y), column.width, segment.height, 4)}
                        fill={colourOf.get(segment.key) ?? 'var(--color-segment-other)'}
                      />
                    ) : (
                      <rect
                        key={segment.key}
                        x={column.x}
                        y={y(segment.y)}
                        width={column.width}
                        height={segment.height}
                        fill={colourOf.get(segment.key) ?? 'var(--color-segment-other)'}
                      />
                    ),
                  )}
                  {column.cut ? (
                    <>
                      <text
                        className={`${styles.label} ${styles.labelStrong}`}
                        x={column.center}
                        y={y(0) - 6}
                        textAnchor="middle"
                      >
                        {format(column.total)}
                      </text>
                      {[0, 4].map((offset) => (
                        <line
                          key={offset}
                          x1={column.x - 2}
                          x2={column.x + column.width + 2}
                          y1={y(PLOT_H * 0.3) + offset + 3}
                          y2={y(PLOT_H * 0.3) + offset - 3}
                          stroke="var(--color-card)"
                          strokeWidth={2}
                        />
                      ))}
                    </>
                  ) : null}
                  {day.label === '' ? null : (
                    <text
                      className={`${styles.axisText} ${day.today === true ? styles.axisStrong : ''}`}
                      x={column.center}
                      y={H - 4}
                      textAnchor="middle"
                    >
                      {day.label}
                    </text>
                  )}
                  {day.future || onSelectDay !== undefined ? null : (
                    <HitRect
                      x={column.center - slot / 2}
                      y={0}
                      width={slot}
                      height={H}
                      label={`${day.title} ${format(totalOf(day))}`}
                      handlers={hit}
                    />
                  )}
                </g>
              );
            })}
          </g>
          <text className={styles.axisText} x={LEFT - 6} y={y(tickY) + 4} textAnchor="end">
            {format(tick)}
          </text>
          <text className={styles.axisText} x={LEFT - 6} y={y(PLOT_H) + 4} textAnchor="end">
            {format(0)}
          </text>
        </svg>
        {onSelectDay === undefined
          ? null
          : geometry.columns.map((column, index) => {
              const day = days[index];
              if (day === undefined || day.future || totalOf(day) <= 0) return null;
              const highest = column.segments.reduce((min, s) => Math.min(min, s.y), PLOT_H);
              return (
                <HitButton
                  key={column.key}
                  view={{ width: W, height: H }}
                  box={{ x: LEFT + column.center - slot / 2, y: 0, width: slot, height: H }}
                  handlers={bind({ key: day.key, x: LEFT + column.center, y: y(highest) })}
                  label={`${day.title}, ${format(totalOf(day))}`}
                  pressed={day.key === selectedDay}
                  onActivate={() => onSelectDay(day.key)}
                />
              );
            })}
        <ChartTooltip
          target={active}
          width={W}
          height={H}
          title={activeDay?.title ?? ''}
          rows={
            activeDay === undefined
              ? []
              : [
                  ...activeDay.segments
                    .filter((s) => s.value > 0)
                    .map((s) => ({
                      label: labelOf.get(s.key) ?? s.key,
                      value: format(s.value),
                      colour: colourOf.get(s.key),
                    })),
                  { label: strings.total, value: format(totalOf(activeDay)) },
                ]
          }
        />
      </div>
      {onSelectDay === undefined || strings.hint === '' ? null : (
        <p className={styles.hint}>{strings.hint}</p>
      )}
      <ChartTable
        caption={strings.title}
        columns={['', ...series.map((entry) => entry.label), strings.total]}
        rows={days.map((day) => [
          day.title,
          ...series.map((entry) => {
            const found = day.segments.find((s) => s.key === entry.key);
            return found === undefined || found.value <= 0 ? '' : format(found.value);
          }),
          format(totalOf(day)),
        ])}
      />
    </div>
  );
}
