import type { CurrencyCode } from '@saldo/core';
import { type PeriodBarInput, periodBarsGeometry, roundedTop } from '@saldo/ui';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';
import { G, Line, Path, Rect, Svg, Text as SvgText } from 'react-native-svg';
import { useHiddenAmounts } from '../../features/hidden/hiddenAmounts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { CHART_FONT, CHART_FONT_MEDIUM, chartMoney } from './chartText';

/** Fixed slot of one period: the plot scrolls when the periods do not fit. */
const SLOT = 56;
const H = 150;
const PLOT_TOP = 22;
const PLOT_H = 106;
const AXIS_W = 56;
const NAV = 28;
const BAR_RADIUS = 4;
const BAR_RATIO = 0.6;
/** «Restano»: room above the tallest bar and under the deepest one, for the label. */
const SIGNED_HEADROOM = 1.2;
/** `openAt: 'end'`: the current column opens this many slots from the right edge (mockup `periodsChart`). */
const END_SLOTS = 2.5;

export interface PhonePeriod extends PeriodBarInput {
  label: string;
  current: boolean;
  /** «Restano»: what is left today on the current column, a dashed outline beside its estimate. */
  outline?: number | null;
}

export type PeriodsLegendMark = 'bar' | 'tick' | 'usual' | 'forecast';

export interface PeriodsLegendItem {
  key: string;
  mark: PeriodsLegendMark;
  label: string;
  /** The colour of a `bar` mark. Default: the text colour. */
  colour?: string;
}

export interface PeriodsChartProps {
  /** Oldest first; the current one is shown on open. */
  periods: readonly PhonePeriod[];
  usual: number | null;
  currency: CurrencyCode;
  strings: {
    spent: string;
    income: string;
    usual: string;
    forecast: string;
    /** «2058 € a fine». */
    forecastLabel: (formatted: string) => string;
    previous: string;
    next: string;
    /** The line under the chart; empty: none. */
    hint: string;
    /** «Restano», in the summary line of the `left` mode. */
    left?: string;
  };
  /**
   * The selected column. Without it the chart keeps its own selection, which starts on the current column.
   * With it the chart is controlled: a tap calls `onSelect` and the parent moves the selection.
   */
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  /**
   * `spent`: the bars from 0, the income tick, the usual line. `left`: the bars around 0 (what is left above,
   * what is short under), the forecast columns dashed.
   */
  mode?: 'spent' | 'left';
  /** The colour of the bars of the `spent` mode: a category colour. Default: the text colour. */
  colour?: string;
  /** The legend over the chart. Default: spent, income, usual, forecast. */
  legend?: readonly PeriodsLegendItem[];
  /** Where the plot opens when it scrolls: the current column in the centre, or near the right edge. */
  openAt?: 'center' | 'end';
  /** The id of a column, for the end-to-end flows. */
  columnTestID?: (key: string) => string;
}

/**
 * «Periodi» on the phone (docs/redesign.md 2.7, 3.3): the web chart on fixed 56 px slots that scroll sideways.
 * A tap selects a period and the line under the chart reads its numbers (the phone has no tooltip). In hidden
 * mode the bars are equal stubs and every amount reads the mask.
 */
export function PeriodsChart({
  periods,
  usual,
  currency,
  strings,
  selectedKey: controlledKey,
  onSelect,
  mode = 'spent',
  colour,
  legend,
  openAt = 'center',
  columnTestID,
}: PeriodsChartProps) {
  const theme = useTheme();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const { palette } = theme;
  const scroll = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);
  const [offset, setOffset] = useState(0);
  const currentKey = periods.find((period) => period.current)?.key ?? periods.at(-1)?.key ?? null;
  const [ownKey, setOwnKey] = useState<string | null>(currentKey);
  const selectedKey = controlledKey === undefined ? ownKey : controlledKey;
  const select = (key: string) => {
    if (controlledKey === undefined) setOwnKey(key);
    onSelect?.(key);
  };
  const barColour = colour ?? palette.text;

  const width = SLOT * periods.length;
  const input: PeriodBarInput[] = periods.map((period) =>
    hidden
      ? { key: period.key, value: 1, tick: null, forecast: null }
      : { key: period.key, value: period.value, tick: period.tick, forecast: period.forecast },
  );
  const geometry = periodBarsGeometry({
    periods: input,
    usual: hidden ? null : usual,
    width,
    height: PLOT_H,
    barRatio: BAR_RATIO,
  });
  const y = (value: number) => PLOT_TOP + value;
  const money = (minor: number) => chartMoney(minor, currency, locale, hidden);

  // «Restano»: one scale from the deepest to the tallest value, the zero line between them.
  const signedValues = periods.flatMap((period) =>
    hidden
      ? [1]
      : [period.value ?? 0, period.forecast?.value ?? 0, period.outline ?? 0].filter(
          (value) => value !== 0,
        ),
  );
  const high = Math.max(0, ...signedValues) * SIGNED_HEADROOM;
  const low = Math.min(0, ...signedValues) * SIGNED_HEADROOM;
  const span = Math.max(1, high - low);
  const signedY = (value: number) => PLOT_TOP + ((high - value) / span) * PLOT_H;
  const zeroY = signedY(0);

  const onViewport = useCallback(
    (event: LayoutChangeEvent) => {
      const w = event.nativeEvent.layout.width;
      setViewport(w);
      const index = periods.findIndex((period) => period.current);
      const target =
        index < 0
          ? width
          : openAt === 'end'
            ? (index + END_SLOTS) * SLOT - w
            : index * SLOT + SLOT / 2 - w / 2;
      scroll.current?.scrollTo({ x: Math.max(0, target), animated: false });
    },
    [periods, width, openAt],
  );

  const maxOffset = Math.max(0, width - viewport);
  const scrolls = viewport > 0 && width > viewport + 1;
  const page = (direction: 1 | -1) =>
    scroll.current?.scrollTo({
      x: Math.min(maxOffset, Math.max(0, offset + direction * viewport)),
      animated: true,
    });

  const amountOf = (period: PhonePeriod) => period.value ?? period.forecast?.value ?? null;
  const selected = periods.find((period) => period.key === selectedKey);
  const summary =
    selected === undefined
      ? ''
      : mode === 'left'
        ? [
            selected.label,
            ...(amountOf(selected) === null
              ? []
              : [`${strings.left ?? ''} ${money(amountOf(selected) ?? 0)}`.trim()]),
          ].join(' · ')
        : [
            selected.label,
            ...(selected.value === null ? [] : [`${strings.spent} ${money(selected.value)}`]),
            ...(selected.tick === null ? [] : [`${strings.income} ${money(selected.tick)}`]),
            ...(selected.forecast === null
              ? []
              : [`${strings.forecast} ${money(selected.forecast.value)}`]),
          ].join(' · ');

  const navButton = (direction: 1 | -1, label: string, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => page(direction)}
      style={({ pressed }) => ({
        width: NAV,
        height: NAV,
        borderRadius: theme.radii.pill,
        borderWidth: 1,
        borderColor: palette.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.3 : pressed ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Icon name={direction === 1 ? 'chevR' : 'chevL'} size={14} color={palette.textMuted} />
    </Pressable>
  );

  const markOf = (item: PeriodsLegendItem): ReactNode => {
    switch (item.mark) {
      case 'bar':
        return (
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: theme.radii.chartMark,
              backgroundColor: item.colour ?? palette.text,
            }}
          />
        );
      case 'tick':
        return (
          <Svg width={14} height={8}>
            <Line
              x1={1}
              x2={13}
              y1={4}
              y2={4}
              stroke={palette.positive}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
        );
      case 'usual':
        return (
          <Svg width={14} height={8}>
            <Line
              x1={1}
              x2={13}
              y1={4}
              y2={4}
              stroke={palette.textMuted}
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />
          </Svg>
        );
      case 'forecast':
        return (
          <Svg width={10} height={10}>
            <Rect
              x={0.75}
              y={0.75}
              width={8.5}
              height={8.5}
              rx={2}
              fill={palette.raised}
              stroke={palette.textMuted}
              strokeDasharray="2 1.5"
            />
          </Svg>
        );
    }
  };
  const legendItems: readonly PeriodsLegendItem[] = legend ?? [
    { key: 'spent', mark: 'bar', label: strings.spent },
    { key: 'income', mark: 'tick', label: strings.income },
    { key: 'usual', mark: 'usual', label: strings.usual },
    { key: 'forecast', mark: 'forecast', label: strings.forecast },
  ];

  const spentColumns = geometry.columns.map((column, index) => {
    const period = periods[index];
    if (period === undefined) return null;
    const isSelected = period.key === selectedKey;
    const top = Math.min(
      column.bar?.y ?? PLOT_H,
      column.forecast?.highY ?? PLOT_H,
      column.forecast?.y ?? PLOT_H,
      column.tickY ?? PLOT_H,
    );
    const label =
      period.forecast !== null
        ? period.current
          ? strings.forecastLabel(money(period.forecast.value))
          : `≈ ${money(period.forecast.value)}`
        : period.value === null
          ? null
          : money(period.value);
    return (
      <G key={column.key}>
        {column.forecast === null ? null : (
          <>
            <Rect
              x={column.x}
              y={y(column.forecast.y)}
              width={column.width}
              height={column.forecast.height}
              rx={4}
              fill={colour === undefined ? palette.raised : theme.tint(colour, 0.22)}
              stroke={colour ?? palette.textMuted}
              strokeDasharray="3 3"
            />
            {column.forecast.lowY === column.forecast.highY ? null : (
              <Line
                x1={column.center}
                x2={column.center}
                y1={y(column.forecast.highY)}
                y2={y(column.forecast.lowY)}
                stroke={palette.textMuted}
                strokeWidth={1.5}
              />
            )}
          </>
        )}
        {column.bar === null || column.bar.height <= 0 ? null : (
          <Path
            d={roundedTop(column.x, y(column.bar.y), column.width, column.bar.height, BAR_RADIUS)}
            fill={barColour}
          />
        )}
        {column.tickY === null ? null : (
          <Line
            x1={column.x - 4}
            x2={column.x + column.width + 4}
            y1={y(column.tickY)}
            y2={y(column.tickY)}
            stroke={palette.positive}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={period.current || column.bar === null ? '4 3' : undefined}
          />
        )}
        {!isSelected || label === null ? null : (
          <SvgText
            x={column.center}
            y={Math.max(PLOT_TOP - 8, y(top) - 6)}
            textAnchor="middle"
            fontFamily={CHART_FONT_MEDIUM}
            fontSize={theme.fontSize.caption}
            fill={palette.text}
          >
            {label}
          </SvgText>
        )}
      </G>
    );
  });

  const leftColumns = periods.map((period, index) => {
    const center = SLOT * index + SLOT / 2;
    const barWidth = SLOT * BAR_RATIO;
    const x = center - barWidth / 2;
    const isSelected = period.key === selectedKey;
    const value = hidden ? 1 : (period.value ?? period.forecast?.value ?? null);
    if (value === null) return null;
    const dashed = period.value === null;
    const positive = value >= 0;
    const tone = positive ? palette.positive : palette.accent;
    const top = positive ? signedY(value) : zeroY;
    const height = Math.abs(signedY(value) - zeroY);
    const outline = hidden ? null : (period.outline ?? null);
    return (
      <G key={period.key}>
        {outline === null ? null : (
          <Rect
            x={x}
            y={outline >= 0 ? signedY(outline) : zeroY}
            width={barWidth}
            height={Math.abs(signedY(outline) - zeroY)}
            rx={3}
            fill="none"
            stroke={palette.positive}
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
        )}
        <Rect
          x={x}
          y={top}
          width={barWidth}
          height={height}
          rx={3}
          fill={dashed ? theme.tint(tone, 0.18) : tone}
          stroke={dashed ? tone : undefined}
          strokeWidth={dashed ? 1.2 : 0}
          strokeDasharray={dashed ? '3 3' : undefined}
        />
        {!isSelected ? null : (
          <SvgText
            x={center}
            y={positive ? Math.max(PLOT_TOP - 8, top - 6) : top + height + 13}
            textAnchor="middle"
            fontFamily={CHART_FONT_MEDIUM}
            fontSize={theme.fontSize.caption}
            fill={palette.text}
          >
            {`${dashed || outline !== null ? '≈ ' : ''}${money(value)}`}
          </SvgText>
        )}
      </G>
    );
  });

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, columnGap: 12 }}>
          {legendItems.map((item) => (
            <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {markOf(item)}
              <Text size="caption" color="textMuted">
                {item.label}
              </Text>
            </View>
          ))}
        </View>
        {scrolls ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {navButton(-1, strings.previous, offset <= 0)}
            {navButton(1, strings.next, offset >= maxOffset - 1)}
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: AXIS_W, height: H }}>
          {mode === 'left' ? (
            <Text
              size="caption"
              color="textFaint"
              tabular
              style={{ position: 'absolute', right: 6, top: zeroY - 7 }}
            >
              {money(0)}
            </Text>
          ) : (
            <>
              <Text
                size="caption"
                color="textFaint"
                tabular
                style={{ position: 'absolute', right: 6, top: y(geometry.tick.y) - 7 }}
              >
                {money(geometry.tick.value)}
              </Text>
              <Text
                size="caption"
                color="textFaint"
                tabular
                style={{ position: 'absolute', right: 6, top: y(PLOT_H) - 7 }}
              >
                {money(0)}
              </Text>
            </>
          )}
        </View>
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onLayout={onViewport}
          onScroll={(event) => setOffset(event.nativeEvent.contentOffset.x)}
          style={{ flex: 1 }}
        >
          <View style={{ width, height: H }}>
            <Svg width={width} height={H}>
              {periods.map((period, index) =>
                period.key !== selectedKey ? null : (
                  <Rect
                    key={`band-${period.key}`}
                    x={SLOT * index + 2}
                    y={0}
                    width={SLOT - 4}
                    height={H}
                    rx={8}
                    fill={palette.track}
                  />
                ),
              )}
              {mode === 'left' ? (
                <Line x1={0} x2={width} y1={zeroY} y2={zeroY} stroke={palette.borderStrong} />
              ) : (
                <>
                  <Line
                    x1={0}
                    x2={width}
                    y1={y(geometry.tick.y)}
                    y2={y(geometry.tick.y)}
                    stroke={palette.border}
                  />
                  <Line x1={0} x2={width} y1={y(PLOT_H)} y2={y(PLOT_H)} stroke={palette.border} />
                  {geometry.usualY === null ? null : (
                    <Line
                      x1={0}
                      x2={width}
                      y1={y(geometry.usualY)}
                      y2={y(geometry.usualY)}
                      stroke={palette.textMuted}
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                    />
                  )}
                </>
              )}
              {mode === 'left' ? leftColumns : spentColumns}
              {periods.map((period, index) => (
                <SvgText
                  key={`label-${period.key}`}
                  x={SLOT * index + SLOT / 2}
                  y={H - 4}
                  textAnchor="middle"
                  fontFamily={
                    period.current || period.key === selectedKey ? CHART_FONT_MEDIUM : CHART_FONT
                  }
                  fontSize={theme.fontSize.caption}
                  fill={
                    period.current || period.key === selectedKey ? palette.text : palette.textMuted
                  }
                >
                  {period.label}
                </SvgText>
              ))}
            </Svg>
            {periods.map((period, index) => {
              const amount = amountOf(period);
              return (
                <Pressable
                  key={period.key}
                  testID={columnTestID?.(period.key)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    amount === null ? period.label : `${period.label}, ${money(amount)}`
                  }
                  accessibilityState={{ selected: period.key === selectedKey }}
                  onPress={() => select(period.key)}
                  style={({ pressed }) => ({
                    position: 'absolute',
                    left: index * SLOT,
                    top: 0,
                    width: SLOT,
                    height: H,
                    borderRadius: theme.radii.input,
                    backgroundColor: pressed ? palette.border : 'transparent',
                  })}
                />
              );
            })}
          </View>
        </ScrollView>
      </View>

      {summary === '' ? null : (
        <Text size="footnote" color="text" tabular>
          {summary}
        </Text>
      )}
      {strings.hint === '' ? null : (
        <Text size="caption" color="textFaint">
          {strings.hint}
        </Text>
      )}
    </View>
  );
}
