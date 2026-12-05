// apps/web/src/ui/charts/BalanceLine.tsx
'use client';

import type { MinorDigits } from '@saldo/core';
import { balanceLineGeometry } from '@saldo/ui';
import { ChartTable } from './ChartTable';
import { ChartTooltip, HitRect, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

/**
 * The widest the line draws, and its height (mockup `conti.js` `lineChart`). The detail is 520 px wide on a
 * desktop and up to 900 px as a page of its own (959 px and less): the line measures it, so its text keeps its size.
 */
const MAX_W = 960;
const HEIGHT = 130;

/**
 * The 8-month line of Conti (redesign 3.4, mockup `lineChart`): a balance at each month end, with dashed round
 * gridlines and their labels on the left, the area under the line, a dot for each month (the last one filled) and
 * the months under the points. Each month is a hover, focus or tap target with its tooltip. The geometry is
 * `balanceLineGeometry` of `@saldo/ui`; the page gives the texts.
 */
export function BalanceLine({
  points,
  monthLabels,
  colour,
  label,
  minorDigits,
  format,
  strings,
}: {
  points: readonly number[];
  /** The short month under each point: «giu». */
  monthLabels: readonly string[];
  /** A CSS colour: the account's palette variable, or the `over` token. */
  colour: string;
  /** The accessible name: «Andamento negli ultimi 8 mesi». */
  label: string;
  /** The currency's minor digits: the gridlines stay one major unit apart at least. */
  minorDigits: MinorDigits;
  format: {
    /** The label of a gridline: whole units. */
    axis: (minor: number) => string;
    money: (minor: number) => string;
    /** A signed difference: «+120,00 €». */
    signed: (minor: number) => string;
  };
  strings: {
    /** The tooltip title of month `index`: «Fine giugno». */
    title: (index: number) => string;
    balance: string;
    vsPrevious: string;
    /** The header of the months' column of the table for screen readers: «Mese». */
    month: string;
  };
}) {
  const [plotRef, width] = useChartWidth(MAX_W, 260);
  const line = balanceLineGeometry({ series: points, width, height: HEIGHT, minorDigits });
  const { active, bind } = useChartHover();
  const last = points.length - 1;
  const activeIndex = active === null ? -1 : Number(active.key);
  const activeValue = points[activeIndex];
  const previous = points[activeIndex - 1];

  return (
    <div className={styles.chart}>
      <div className={styles.plot} ref={plotRef}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={label}
        >
          {line.ticks.map((tick) => (
            <g key={tick.value}>
              <line
                className={styles.grid}
                x1={line.plot.left}
                x2={line.plot.right}
                y1={tick.y}
                y2={tick.y}
                strokeDasharray="2 3"
              />
              <text
                className={styles.axisText}
                x={line.plot.left - 6}
                y={tick.y + 3.5}
                textAnchor="end"
              >
                {format.axis(tick.value)}
              </text>
            </g>
          ))}
          <path d={line.area} fill={colour} fillOpacity={0.07} />
          <path
            d={line.line}
            fill="none"
            stroke={colour}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {line.points.map((point, index) => (
            <g key={monthLabels[index] ?? index}>
              <text
                className={`${styles.axisText} ${index === last ? styles.axisStrong : ''}`}
                x={point.x}
                y={HEIGHT - 6}
                textAnchor="middle"
              >
                {monthLabels[index] ?? ''}
              </text>
              <circle
                cx={point.x}
                cy={point.y}
                r={index === last ? 3.5 : 2.5}
                fill={index === last ? colour : 'var(--color-card)'}
                stroke={colour}
                strokeWidth={1.5}
              />
            </g>
          ))}
          {line.bands.map((band, index) => {
            const point = line.points[index];
            const value = points[index];
            if (point === undefined || value === undefined) return null;
            return (
              <HitRect
                // biome-ignore lint/suspicious/noArrayIndexKey: one band for each month, in order
                key={index}
                x={band.x}
                y={0}
                width={band.width}
                height={HEIGHT}
                label={`${strings.title(index)}: ${format.money(value)}`}
                handlers={bind({ key: String(index), x: point.x, y: point.y })}
              />
            );
          })}
        </svg>
        <ChartTooltip
          target={active}
          width={width}
          height={HEIGHT}
          title={activeValue === undefined ? '' : strings.title(activeIndex)}
          rows={
            activeValue === undefined
              ? []
              : [
                  { label: strings.balance, value: format.money(activeValue) },
                  ...(previous === undefined
                    ? []
                    : [
                        { label: strings.vsPrevious, value: format.signed(activeValue - previous) },
                      ]),
                ]
          }
        />
      </div>
      <ChartTable
        caption={label}
        columns={[strings.month, strings.balance]}
        rows={points.map((value, index) => [strings.title(index), format.money(value)])}
      />
    </div>
  );
}
