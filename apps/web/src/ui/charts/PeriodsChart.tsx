// apps/web/src/ui/charts/PeriodsChart.tsx
'use client';

import { type PeriodBarInput, periodBarsGeometry, roundedTop } from '@saldo/ui';
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import { Icon } from '../Icon';
import { ChartLegend, type LegendItem } from './ChartLegend';
import { ChartTable } from './ChartTable';
import { ChartTooltip, HitButton, HitRect, useChartHover, useChartWidth } from './ChartTooltip';
import styles from './chartsV2.module.css';

const MAX_W = 680;
const H = 150;
const PLOT_TOP = 20;
const PLOT_H = 110;
const LEFT = 64;
const BAR_RATIO = 0.6;
/** Room above and under the bars of «Restano», for their labels. */
const SIGNED_HEADROOM = 1.2;
/** The narrowest column that keeps its tick and its amount apart (mockup, 390 px): below it the chart scrolls. */
const MIN_SLOT = 52;
/** The half width of the caps of the min–max whisker (mockup `.whisk`). */
const CAP = 4;

export interface PeriodsChartPeriod extends PeriodBarInput {
  label: string;
  current: boolean;
  /** The name of the period in the tooltip and on its button («27 ott – 26 nov»); `label` without it. */
  title?: string;
  /**
   * A dashed outline on the column: in «Uscite», the end estimate above the bar of a running period; in
   * «Restano», what is left today beside the end estimate that the bar shows.
   */
  outline?: number | null;
}

export interface PeriodsChartStrings {
  title: string;
  spent: string;
  income: string;
  usual: string;
  forecast: string;
  /** «≈ 2058 €»: the label of an estimate. */
  forecastLabel: (formatted: string) => string;
  range: string;
  /** «Restano» mode: the legend of a bar above 0, under 0, and of an estimate. */
  left?: string;
  short?: string;
  estimate?: string;
  /** With `colour`: the name of the one series (a category). */
  series?: string;
  /** ‹ and › when the columns do not fit and the chart scrolls (the phone width). */
  previous?: string;
  next?: string;
}

/**
 * «Periodi» (docs/redesign.md 2.7): ink bars of what each period spent, the green income tick, the dashed usual
 * line, and for the current and future periods a dashed forecast box with its min–max whisker. The current
 * period sits on a light band. One scale for everything.
 *
 * Statistics adds: `onSelect` makes each column a button that opens its period (`selectedKey` is the one on the
 * page, with its amount above it); `mode="left"` draws what was left, around a zero line; `colour` draws the
 * bars of one category, with no income tick.
 */
export function PeriodsChart({
  periods,
  usual,
  format,
  strings,
  selectedKey,
  onSelect,
  onIntent,
  mode = 'spent',
  colour,
  hideLegend = false,
}: {
  periods: readonly PeriodsChartPeriod[];
  usual: number | null;
  /** In `mode="left"`, a formatter with a sign. */
  format: (minor: number) => string;
  strings: PeriodsChartStrings;
  /** The period the page shows. Undefined: the band marks the current period and no amount shows above it. */
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  /** A column under the pointer or the focus: the page starts its queries. */
  onIntent?: (key: string) => void;
  mode?: 'spent' | 'left';
  colour?: string;
  hideLegend?: boolean;
}) {
  const [plotRef, fitW] = useChartWidth(MAX_W);
  // Too many columns for the width (the phone): the chart keeps a usable column and scrolls (mockup, 390 px).
  const W = Math.max(fitW, LEFT + periods.length * MIN_SLOT);
  const scrolls = W > fitW;
  const INNER_W = W - LEFT;
  const [edge, setEdge] = useState({ start: true, end: false });
  const { active, bind } = useChartHover();
  const y = (value: number) => PLOT_TOP + value;
  const slot = periods.length === 0 ? INNER_W : INNER_W / periods.length;
  const activePeriod = periods.find((period) => period.key === active?.key);
  const banded = (period: PeriodsChartPeriod) =>
    selectedKey === undefined ? period.current : period.key === selectedKey;
  const nameOf = (period: PeriodsChartPeriod) => period.title ?? period.label;

  // A scrolling chart opens on the period of the page, as the phone's does.
  const focusIndex = periods.findIndex(banded);
  useLayoutEffect(() => {
    const scroller = plotRef.current;
    if (scroller === null || !scrolls) return;
    const centre = LEFT + slot * Math.max(0, focusIndex) + slot / 2;
    scroller.scrollLeft = Math.max(0, centre - scroller.clientWidth / 2);
  }, [plotRef, scrolls, slot, focusIndex]);
  useEffect(() => {
    const scroller = plotRef.current;
    if (scroller === null || !scrolls) return;
    const read = () =>
      setEdge({
        start: scroller.scrollLeft <= 1,
        end: scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1,
      });
    read();
    scroller.addEventListener('scroll', read, { passive: true });
    return () => scroller.removeEventListener('scroll', read);
  }, [plotRef, scrolls]);
  const page = (direction: -1 | 1) =>
    plotRef.current?.scrollBy({ left: direction * slot * 3, behavior: 'smooth' });

  const legend: LegendItem[] =
    colour !== undefined
      ? [
          { key: 'series', label: strings.series ?? strings.spent, colour },
          ...(usual === null
            ? []
            : [
                {
                  key: 'usual',
                  label: strings.usual,
                  colour: 'var(--color-text-muted)',
                  mark: <LegendLine colour="var(--color-text-muted)" width={1.5} dashed />,
                },
              ]),
        ]
      : mode === 'left'
        ? [
            { key: 'left', label: strings.left ?? strings.spent, colour: POSITIVE_BAR },
            { key: 'short', label: strings.short ?? strings.spent, colour: 'var(--color-accent)' },
            {
              key: 'estimate',
              label: strings.estimate ?? strings.forecast,
              colour: 'var(--color-raised)',
              mark: <LegendBox />,
            },
          ]
        : [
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
            ...(periods.some((period) => period.forecast !== null)
              ? [
                  {
                    key: 'forecast',
                    label: strings.forecast,
                    colour: 'var(--color-raised)',
                    mark: <LegendBox />,
                  },
                ]
              : []),
          ];

  /** The button (or the tooltip target) of a column, over its whole slot. */
  const hit = (period: PeriodsChartPeriod, index: number, anchorY: number) => {
    const handlers = bind({ key: period.key, x: LEFT + slot * index + slot / 2, y: anchorY });
    const value = period.value ?? period.forecast?.value ?? null;
    const label = value === null ? nameOf(period) : `${nameOf(period)}, ${format(value)}`;
    const box = { x: LEFT + slot * index, y: 0, width: slot, height: H };
    if (onSelect === undefined) {
      return <HitRect {...box} label={label} handlers={handlers} />;
    }
    return (
      <HitButton
        view={{ width: W, height: H }}
        box={box}
        handlers={handlers}
        label={label}
        current={period.key === selectedKey}
        onActivate={() => onSelect(period.key)}
        onIntent={onIntent === undefined ? undefined : () => onIntent(period.key)}
      />
    );
  };

  const body =
    mode === 'left'
      ? signedColumns({ periods, width: INNER_W, format, strings, banded, y })
      : spentColumns({
          periods,
          usual,
          width: INNER_W,
          format,
          strings,
          banded,
          y,
          colour,
          withCaption: selectedKey !== undefined,
          selectedKey: selectedKey ?? null,
        });

  const hits = periods.map((period, index) => (
    <Fragment key={period.key}>{hit(period, index, body.anchors[index] ?? y(PLOT_H))}</Fragment>
  ));

  const nav =
    scrolls && strings.previous !== undefined && strings.next !== undefined ? (
      <div className={styles.periodsNav}>
        <button
          type="button"
          className={styles.periodsNavButton}
          aria-label={strings.previous}
          disabled={edge.start}
          onClick={() => page(-1)}
        >
          <Icon name="chevL" size={15} />
        </button>
        <button
          type="button"
          className={styles.periodsNavButton}
          aria-label={strings.next}
          disabled={edge.end}
          onClick={() => page(1)}
        >
          <Icon name="chevR" size={15} />
        </button>
      </div>
    ) : null;

  return (
    <div className={styles.chart}>
      {hideLegend && nav === null ? null : (
        <div className={styles.chartTop}>
          {hideLegend ? <span /> : <ChartLegend items={legend} />}
          {nav}
        </div>
      )}
      <div className={scrolls ? styles.scroll : undefined} ref={plotRef}>
        <div className={styles.plot} style={scrolls ? { width: W } : undefined}>
          <svg
            className={styles.svg}
            viewBox={`0 0 ${W} ${H}`}
            aria-hidden={onSelect !== undefined}
          >
            <title>{strings.title}</title>
            <g transform={`translate(${LEFT} 0)`}>{body.marks}</g>
            {body.axis}
            {onSelect === undefined ? <g>{hits}</g> : null}
          </svg>
          {onSelect === undefined ? null : hits}
          <ChartTooltip
            target={active}
            width={W}
            height={H}
            title={activePeriod === undefined ? '' : nameOf(activePeriod)}
            rows={activePeriod === undefined ? [] : body.tooltip(activePeriod)}
          />
        </div>
      </div>
      <ChartTable caption={strings.title} columns={body.table.columns} rows={body.table.rows} />
    </div>
  );
}

const POSITIVE_BAR = 'color-mix(in srgb, var(--color-positive) 75%, transparent)';

interface ColumnsBody {
  marks: ReactNode;
  axis: ReactNode;
  /** The tooltip anchor of each column, in SVG units. */
  anchors: number[];
  tooltip: (period: PeriodsChartPeriod) => { label: string; value: string }[];
  table: { columns: string[]; rows: string[][] };
}

/** «Uscite» (and one category): bars from the zero line, on the shared scale of `periodBarsGeometry`. */
function spentColumns({
  periods,
  usual,
  width,
  format,
  strings,
  banded,
  y,
  colour,
  withCaption,
  selectedKey,
}: {
  periods: readonly PeriodsChartPeriod[];
  usual: number | null;
  width: number;
  format: (minor: number) => string;
  strings: PeriodsChartStrings;
  banded: (period: PeriodsChartPeriod) => boolean;
  y: (value: number) => number;
  colour: string | undefined;
  withCaption: boolean;
  selectedKey: string | null;
}): ColumnsBody {
  // An outline without a forecast joins the scale as a forecast of one value: the geometry has its height.
  const geometry = periodBarsGeometry({
    periods: periods.map((period) => ({
      key: period.key,
      value: period.value,
      tick: period.tick,
      forecast:
        period.forecast ??
        (period.outline === undefined || period.outline === null
          ? null
          : { value: period.outline, low: period.outline, high: period.outline }),
    })),
    usual,
    width,
    height: PLOT_H,
    barRatio: BAR_RATIO,
  });
  const fill = colour ?? 'var(--color-text)';
  const estimateStroke = colour ?? 'var(--color-text-muted)';
  const estimateFill =
    colour === undefined ? 'var(--color-raised)' : `color-mix(in srgb, ${colour} 22%, transparent)`;
  const slot = periods.length === 0 ? width : width / periods.length;
  // «il solito» stops at the current column: the forecast columns are estimates of their own (mockup).
  const known = periods.reduce(
    (last, period, index) => (period.forecast === null ? index : last),
    -1,
  );
  const usualEnd = known < 0 ? width : Math.min(width, slot * (known + 1));
  const anchors = geometry.columns.map((column) =>
    y(Math.min(column.bar?.y ?? PLOT_H, column.forecast?.highY ?? PLOT_H, column.tickY ?? PLOT_H)),
  );

  const marks = (
    <>
      {geometry.columns.map((column, index) => {
        const period = periods[index];
        if (period === undefined || !banded(period)) return null;
        return (
          <rect
            key={`band-${column.key}`}
            className={styles.band}
            x={column.center - slot / 2 + 2}
            y={0}
            width={slot - 4}
            height={H}
            rx={8}
          />
        );
      })}
      <line
        className={styles.grid}
        x1={0}
        x2={width}
        y1={y(geometry.tick.y)}
        y2={y(geometry.tick.y)}
      />
      <line className={styles.grid} x1={0} x2={width} y1={y(PLOT_H)} y2={y(PLOT_H)} />
      {geometry.usualY === null ? null : (
        <line
          className={styles.usual}
          x1={0}
          x2={usualEnd}
          y1={y(geometry.usualY)}
          y2={y(geometry.usualY)}
        />
      )}
      {geometry.columns.map((column, index) => {
        const period = periods[index];
        if (period === undefined) return null;
        const outlineOnly = period.forecast === null && column.forecast !== null;
        const caption = captionOf(period, format, strings);
        const showCaption = withCaption ? period.key === selectedKey : period.current;
        return (
          <g key={column.key}>
            {column.forecast === null || outlineOnly ? null : (
              <>
                <rect
                  x={column.x}
                  y={y(column.forecast.y)}
                  width={column.width}
                  height={column.forecast.height}
                  rx={4}
                  fill={estimateFill}
                  stroke={estimateStroke}
                  strokeDasharray="3 3"
                />
                {column.forecast.lowY === column.forecast.highY ? null : (
                  // The min–max range: an I-bar with its caps (mockup `.whisk`).
                  <path
                    d={[
                      `M${column.center} ${y(column.forecast.highY)}V${y(column.forecast.lowY)}`,
                      `M${column.center - CAP} ${y(column.forecast.highY)}h${CAP * 2}`,
                      `M${column.center - CAP} ${y(column.forecast.lowY)}h${CAP * 2}`,
                    ].join('')}
                    fill="none"
                    stroke="var(--color-text-muted)"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                  />
                )}
              </>
            )}
            {outlineOnly &&
            column.forecast !== null &&
            column.bar !== null &&
            column.forecast.y < column.bar.y ? (
              <rect
                x={column.x}
                y={y(column.forecast.y)}
                width={column.width}
                height={column.bar.y - column.forecast.y + 2}
                rx={4}
                fill="none"
                stroke={fill}
                strokeWidth={1.5}
                strokeDasharray="3 3"
                opacity={0.7}
              />
            ) : null}
            {column.bar === null || column.bar.height <= 0 ? null : (
              <path
                d={roundedTop(column.x, y(column.bar.y), column.width, column.bar.height, 4)}
                fill={fill}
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
            {showCaption && caption !== null ? (
              <text
                className={`${styles.label} ${styles.labelStrong}`}
                x={column.center}
                y={(anchors[index] ?? y(PLOT_H)) - 6}
                textAnchor="middle"
              >
                {caption}
              </text>
            ) : null}
            <text
              className={`${styles.axisText} ${banded(period) ? styles.axisStrong : ''}`}
              x={column.center}
              y={H - 4}
              textAnchor="middle"
            >
              {period.label}
            </text>
          </g>
        );
      })}
    </>
  );

  const axis = (
    <>
      <text className={styles.axisText} x={LEFT - 6} y={y(geometry.tick.y) + 4} textAnchor="end">
        {format(geometry.tick.value)}
      </text>
      <text className={styles.axisText} x={LEFT - 6} y={y(PLOT_H) + 4} textAnchor="end">
        {format(0)}
      </text>
    </>
  );

  return {
    marks,
    axis,
    anchors,
    tooltip: (period) => [
      ...(period.value === null ? [] : [{ label: strings.spent, value: format(period.value) }]),
      ...(period.outline === undefined || period.outline === null || period.forecast !== null
        ? []
        : [{ label: strings.forecast, value: format(period.outline) }]),
      ...(period.tick === null ? [] : [{ label: strings.income, value: format(period.tick) }]),
      ...(period.forecast === null
        ? []
        : [
            { label: strings.forecast, value: format(period.forecast.value) },
            ...(period.forecast.low === period.forecast.high
              ? []
              : [
                  {
                    label: strings.range,
                    value: `${format(period.forecast.low)} – ${format(period.forecast.high)}`,
                  },
                ]),
          ]),
    ],
    table: {
      columns: ['', strings.spent, strings.income, strings.forecast],
      rows: periods.map((period) => [
        period.title ?? period.label,
        period.value === null ? '' : format(period.value),
        period.tick === null ? '' : format(period.tick),
        period.forecast !== null
          ? format(period.forecast.value)
          : period.outline === undefined || period.outline === null
            ? ''
            : format(period.outline),
      ]),
    },
  };
}

/** The amount above a column: its spend, or its estimate. */
function captionOf(
  period: PeriodsChartPeriod,
  format: (minor: number) => string,
  strings: PeriodsChartStrings,
): string | null {
  if (period.forecast !== null) return strings.forecastLabel(format(period.forecast.value));
  if (
    period.outline !== undefined &&
    period.outline !== null &&
    period.outline > (period.value ?? 0)
  ) {
    return strings.forecastLabel(format(period.outline));
  }
  return period.value === null ? null : format(period.value);
}

/**
 * «Restano»: what each period kept (above the zero line) or missed (under it). A forecast column is an outline
 * of its estimate; the current column shows the end estimate, with what is left today as a dashed outline.
 * The geometry is signed, so it is drawn here and not by `periodBarsGeometry` (which keeps values at 0 or more).
 */
function signedColumns({
  periods,
  width,
  format,
  strings,
  banded,
  y,
}: {
  periods: readonly PeriodsChartPeriod[];
  width: number;
  format: (minor: number) => string;
  strings: PeriodsChartStrings;
  banded: (period: PeriodsChartPeriod) => boolean;
  y: (value: number) => number;
}): ColumnsBody {
  const amountOf = (period: PeriodsChartPeriod) => period.value ?? period.forecast?.value ?? null;
  const all = periods.flatMap((period) => [
    amountOf(period) ?? 0,
    period.outline === undefined || period.outline === null ? 0 : period.outline,
  ]);
  const high = Math.max(0, ...all) * SIGNED_HEADROOM;
  const low = Math.min(0, ...all) * SIGNED_HEADROOM;
  const range = Math.max(1, high - low);
  // A label sits under a bar below 0: keep room for it at the bottom.
  const at = (value: number) => ((high - value) / range) * (PLOT_H - 6);
  const zero = at(0);
  const slot = periods.length === 0 ? width : width / periods.length;
  const barWidth = slot * BAR_RATIO;
  const anchors: number[] = [];

  const marks = (
    <>
      {periods.map((period, index) =>
        banded(period) ? (
          <rect
            key={`band-${period.key}`}
            className={styles.band}
            x={slot * index + 2}
            y={0}
            width={slot - 4}
            height={H}
            rx={8}
          />
        ) : null,
      )}
      <line className={styles.grid} x1={0} x2={width} y1={y(zero)} y2={y(zero)} />
      {periods.map((period, index) => {
        const value = amountOf(period);
        const center = slot * index + slot / 2;
        const x = center - barWidth / 2;
        if (value === null) {
          anchors.push(y(zero));
          return null;
        }
        const positive = value >= 0;
        const top = positive ? at(value) : zero;
        const height = Math.abs(at(value) - zero);
        const estimate = period.forecast !== null;
        const stroke = positive ? 'var(--color-positive)' : 'var(--color-accent)';
        const outline = period.outline ?? null;
        const labelY = positive ? y(top) - 6 : y(top + height) + 13;
        anchors.push(y(positive ? top : zero));
        return (
          <g key={period.key}>
            {outline === null ? null : (
              <rect
                x={x}
                y={y(outline >= 0 ? at(outline) : zero)}
                width={barWidth}
                height={Math.abs(at(outline) - zero)}
                rx={3}
                fill="none"
                stroke="var(--color-positive)"
                strokeWidth={1.2}
                strokeDasharray="3 3"
                opacity={0.7}
              />
            )}
            <rect
              x={x}
              y={y(top)}
              width={barWidth}
              height={height}
              rx={3}
              fill={
                estimate
                  ? `color-mix(in srgb, ${stroke} 18%, transparent)`
                  : positive
                    ? POSITIVE_BAR
                    : 'var(--color-accent)'
              }
              stroke={estimate ? stroke : undefined}
              strokeWidth={estimate ? 1.2 : undefined}
              strokeDasharray={estimate ? '3 3' : undefined}
            />
            <text
              className={
                banded(period) ? `${styles.label} ${styles.labelStrong}` : styles.labelMuted
              }
              x={center}
              y={labelY}
              textAnchor="middle"
            >
              {estimate || outline !== null ? strings.forecastLabel(format(value)) : format(value)}
            </text>
            <text
              className={`${styles.axisText} ${banded(period) ? styles.axisStrong : ''}`}
              x={center}
              y={H - 4}
              textAnchor="middle"
            >
              {period.label}
            </text>
          </g>
        );
      })}
    </>
  );

  const axis = (
    <text className={styles.axisText} x={LEFT - 6} y={y(zero) + 4} textAnchor="end">
      {format(0)}
    </text>
  );

  const nameOfValue = (value: number) =>
    value >= 0 ? (strings.left ?? strings.spent) : (strings.short ?? strings.spent);
  return {
    marks,
    axis,
    anchors,
    tooltip: (period) => {
      const value = amountOf(period);
      return [
        ...(value === null ? [] : [{ label: nameOfValue(value), value: format(value) }]),
        ...(period.outline === undefined || period.outline === null
          ? []
          : [{ label: nameOfValue(period.outline), value: format(period.outline) }]),
      ];
    },
    table: {
      columns: ['', strings.left ?? strings.spent],
      rows: periods.map((period) => {
        const value = amountOf(period);
        return [period.title ?? period.label, value === null ? '' : format(value)];
      }),
    },
  };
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
