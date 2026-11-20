// apps/web/src/ui/charts/PeriodsChart.tsx
'use client';

import { type PeriodBarInput, periodBarsGeometry } from '@saldo/ui';
import { ChartLegend } from './ChartLegend';
import { ChartTable } from './ChartTable';
import { ChartTooltip, HitRect, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

const MAX_W = 680;
const H = 150;
const PLOT_TOP = 20;
const PLOT_H = 110;
const LEFT = 64;

export interface PeriodsChartPeriod extends PeriodBarInput {
  label: string;
  current: boolean;
}

export interface PeriodsChartStrings {
  title: string;
  spent: string;
  income: string;
  usual: string;
  forecast: string;
  /** «2058 € a fine». */
  forecastLabel: (formatted: string) => string;
  range: string;
}

/**
 * «Periodi» (docs/redesign.md 2.7): ink bars of what each period spent (or what was left), the green income tick,
 * the dashed usual line, and for the current and future periods a dashed forecast box with its min–max whisker.
 * The current period sits on a light band. One scale for everything.
 */
export function PeriodsChart({
  periods,
  usual,
  format,
  strings,
}: {
  periods: readonly PeriodsChartPeriod[];
  usual: number | null;
  format: (minor: number) => string;
  strings: PeriodsChartStrings;
}) {
  const [plotRef, W] = useChartWidth(MAX_W);
  const geometry = periodBarsGeometry({ periods, usual, width: W - LEFT, height: PLOT_H });
  const { active, bind } = useChartHover();
  const y = (value: number) => PLOT_TOP + value;
  const activePeriod = periods.find((period) => period.key === active?.key);
  const current = geometry.columns.find((_, index) => periods[index]?.current === true);

  return (
    <div className={styles.chart}>
      <ChartLegend
        items={[
          { key: 'spent', label: strings.spent, colour: 'var(--color-text)' },
          {
            key: 'income',
            label: strings.income,
            colour: 'var(--color-positive)',
            mark: <LegendLine colour="var(--color-positive)" width={2} />,
          },
          {
            key: 'usual',
            label: strings.usual,
            colour: 'var(--color-text-muted)',
            mark: <LegendLine colour="var(--color-text-muted)" width={1.5} dashed />,
          },
          {
            key: 'forecast',
            label: strings.forecast,
            colour: 'var(--color-raised)',
            mark: <LegendBox />,
          },
        ]}
      />
      <div className={styles.plot} ref={plotRef}>
        <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`}>
          <title>{strings.title}</title>
          <g transform={`translate(${LEFT} 0)`}>
            {current === undefined ? null : (
              <rect
                className={styles.band}
                x={current.center - current.width * 0.75}
                y={0}
                width={current.width * 1.5}
                height={H}
                rx={8}
              />
            )}
            <line
              className={styles.grid}
              x1={0}
              x2={W - LEFT}
              y1={y(geometry.tick.y)}
              y2={y(geometry.tick.y)}
            />
            <line className={styles.grid} x1={0} x2={W - LEFT} y1={y(PLOT_H)} y2={y(PLOT_H)} />
            {geometry.usualY === null ? null : (
              <line
                className={styles.usual}
                x1={0}
                x2={W - LEFT}
                y1={y(geometry.usualY)}
                y2={y(geometry.usualY)}
              />
            )}
            {geometry.columns.map((column, index) => {
              const period = periods[index];
              if (period === undefined) return null;
              return (
                <g key={column.key}>
                  {column.forecast === null ? null : (
                    <>
                      <rect
                        x={column.x}
                        y={y(column.forecast.y)}
                        width={column.width}
                        height={column.forecast.height}
                        rx={4}
                        fill="var(--color-raised)"
                        stroke="var(--color-text-muted)"
                        strokeDasharray="3 3"
                      />
                      <line
                        x1={column.center}
                        x2={column.center}
                        y1={y(column.forecast.highY)}
                        y2={y(column.forecast.lowY)}
                        stroke="var(--color-text-muted)"
                        strokeWidth={1.5}
                      />
                    </>
                  )}
                  {column.forecast === null ||
                  period.forecast === null ||
                  !period.current ? null : (
                    <text
                      className={`${styles.label} ${styles.labelStrong}`}
                      x={column.center}
                      y={y(column.forecast.highY) - 6}
                      textAnchor="middle"
                    >
                      {strings.forecastLabel(format(period.forecast.value))}
                    </text>
                  )}
                  {column.bar === null || column.bar.height <= 0 ? null : (
                    <path
                      d={roundedTop(column.x, y(column.bar.y), column.width, column.bar.height, 4)}
                      fill="var(--color-text)"
                    />
                  )}
                  {column.tickY === null ? null : (
                    <line
                      x1={column.x - 4}
                      x2={column.x + column.width + 4}
                      y1={y(column.tickY)}
                      y2={y(column.tickY)}
                      stroke="var(--color-positive)"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeDasharray={period.current || column.bar === null ? '4 3' : undefined}
                    />
                  )}
                  <text
                    className={`${styles.axisText} ${period.current ? styles.axisStrong : ''}`}
                    x={column.center}
                    y={H - 4}
                    textAnchor="middle"
                  >
                    {period.label}
                  </text>
                  <HitRect
                    x={column.center - (W - LEFT) / periods.length / 2}
                    y={0}
                    width={(W - LEFT) / periods.length}
                    height={H}
                    label={period.label}
                    handlers={bind({
                      key: column.key,
                      x: LEFT + column.center,
                      y: y(column.bar?.y ?? column.forecast?.y ?? PLOT_H),
                    })}
                  />
                </g>
              );
            })}
          </g>
          <text
            className={styles.axisText}
            x={LEFT - 6}
            y={y(geometry.tick.y) + 4}
            textAnchor="end"
          >
            {format(geometry.tick.value)}
          </text>
          <text className={styles.axisText} x={LEFT - 6} y={y(PLOT_H) + 4} textAnchor="end">
            {format(0)}
          </text>
        </svg>
        <ChartTooltip
          target={active}
          width={W}
          height={H}
          title={activePeriod?.label ?? ''}
          rows={
            activePeriod === undefined
              ? []
              : [
                  ...(activePeriod.value === null
                    ? []
                    : [{ label: strings.spent, value: format(activePeriod.value) }]),
                  ...(activePeriod.tick === null
                    ? []
                    : [{ label: strings.income, value: format(activePeriod.tick) }]),
                  ...(activePeriod.forecast === null
                    ? []
                    : [
                        { label: strings.forecast, value: format(activePeriod.forecast.value) },
                        {
                          label: strings.range,
                          value: `${format(activePeriod.forecast.low)} – ${format(activePeriod.forecast.high)}`,
                        },
                      ]),
                ]
          }
        />
      </div>
      <ChartTable
        caption={strings.title}
        columns={['', strings.spent, strings.income, strings.forecast]}
        rows={periods.map((period) => [
          period.label,
          period.value === null ? '' : format(period.value),
          period.tick === null ? '' : format(period.tick),
          period.forecast === null ? '' : format(period.forecast.value),
        ])}
      />
    </div>
  );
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

/** The legend shows the mark the chart draws (`dataviz`): a tick, a dashed line, a dashed box. */
function LegendLine({
  colour,
  width,
  dashed = false,
}: {
  colour: string;
  width: number;
  dashed?: boolean;
}) {
  return (
    <svg width={14} height={8} aria-hidden="true">
      <line
        x1={1}
        x2={13}
        y1={4}
        y2={4}
        stroke={colour}
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray={dashed ? '3 2' : undefined}
      />
    </svg>
  );
}

function LegendBox() {
  return (
    <svg width={10} height={10} aria-hidden="true">
      <rect
        x={0.75}
        y={0.75}
        width={8.5}
        height={8.5}
        rx={2}
        fill="var(--color-raised)"
        stroke="var(--color-text-muted)"
        strokeDasharray="2 1.5"
      />
    </svg>
  );
}
