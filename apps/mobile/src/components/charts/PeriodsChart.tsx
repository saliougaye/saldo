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

export interface PhonePeriod extends PeriodBarInput {
  label: string;
  current: boolean;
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
    hint: string;
  };
}

/**
 * «Periodi» on the phone (docs/redesign.md 2.7, 3.3): the web chart on fixed 56 px slots that scroll sideways.
 * A tap selects a period and the line under the chart reads its numbers (the phone has no tooltip). In hidden
 * mode the bars are equal stubs and every amount reads the mask.
 */
export function PeriodsChart({ periods, usual, currency, strings }: PeriodsChartProps) {
  const theme = useTheme();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const { palette } = theme;
  const scroll = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);
  const [offset, setOffset] = useState(0);
  const currentKey = periods.find((period) => period.current)?.key ?? periods.at(-1)?.key ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(currentKey);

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
  });
  const y = (value: number) => PLOT_TOP + value;
  const money = (minor: number) => chartMoney(minor, currency, locale, hidden);

  const onViewport = useCallback(
    (event: LayoutChangeEvent) => {
      const w = event.nativeEvent.layout.width;
      setViewport(w);
      const index = periods.findIndex((period) => period.current);
      const target = index < 0 ? width : index * SLOT + SLOT / 2 - w / 2;
      scroll.current?.scrollTo({ x: Math.max(0, target), animated: false });
    },
    [periods, width],
  );

  const maxOffset = Math.max(0, width - viewport);
  const page = (direction: 1 | -1) =>
    scroll.current?.scrollTo({
      x: Math.min(maxOffset, Math.max(0, offset + direction * viewport)),
      animated: true,
    });

  const selected = periods.find((period) => period.key === selectedKey);
  const summary =
    selected === undefined
      ? ''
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
      })}
    >
      <Icon name={direction === 1 ? 'chevR' : 'chevL'} size={14} color={palette.textMuted} />
    </Pressable>
  );

  const legendItem = (mark: ReactNode, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {mark}
      <Text size="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, columnGap: 12 }}>
          {legendItem(
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: theme.radii.chartMark,
                backgroundColor: palette.text,
              }}
            />,
            strings.spent,
          )}
          {legendItem(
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
            </Svg>,
            strings.income,
          )}
          {legendItem(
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
            </Svg>,
            strings.usual,
          )}
          {legendItem(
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
            </Svg>,
            strings.forecast,
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {navButton(-1, strings.previous, offset <= 0)}
          {navButton(1, strings.next, offset >= maxOffset - 1)}
        </View>
      </View>

      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: AXIS_W, height: H }}>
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
              {periods.map((period, index) => {
                const column = geometry.columns[index];
                if (column === undefined || !period.current) return null;
                return (
                  <Rect
                    key={`band-${period.key}`}
                    x={column.center - SLOT / 2 + 2}
                    y={0}
                    width={SLOT - 4}
                    height={H}
                    rx={8}
                    fill={palette.track}
                  />
                );
              })}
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
              {geometry.columns.map((column, index) => {
                const period = periods[index];
                if (period === undefined) return null;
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
                          fill={palette.raised}
                          stroke={palette.textMuted}
                          strokeDasharray="3 3"
                        />
                        <Line
                          x1={column.center}
                          x2={column.center}
                          y1={y(column.forecast.highY)}
                          y2={y(column.forecast.lowY)}
                          stroke={palette.textMuted}
                          strokeWidth={1.5}
                        />
                      </>
                    )}
                    {column.forecast === null ||
                    period.forecast === null ||
                    !period.current ? null : (
                      <SvgText
                        x={column.center}
                        y={y(column.forecast.highY) - 6}
                        textAnchor="middle"
                        fontFamily={CHART_FONT_MEDIUM}
                        fontSize={theme.fontSize.caption}
                        fill={palette.text}
                      >
                        {strings.forecastLabel(money(period.forecast.value))}
                      </SvgText>
                    )}
                    {column.bar === null || column.bar.height <= 0 ? null : (
                      <Path
                        d={roundedTop(
                          column.x,
                          y(column.bar.y),
                          column.width,
                          column.bar.height,
                          BAR_RADIUS,
                        )}
                        fill={palette.text}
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
                    <SvgText
                      x={column.center}
                      y={H - 4}
                      textAnchor="middle"
                      fontFamily={period.current ? CHART_FONT_MEDIUM : CHART_FONT}
                      fontSize={theme.fontSize.caption}
                      fill={period.current ? palette.text : palette.textMuted}
                    >
                      {period.label}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
            {periods.map((period, index) => (
              <Pressable
                key={period.key}
                accessibilityRole="button"
                accessibilityLabel={period.label}
                accessibilityState={{ selected: period.key === selectedKey }}
                onPress={() => setSelectedKey(period.key)}
                style={{
                  position: 'absolute',
                  left: index * SLOT,
                  top: 0,
                  width: SLOT,
                  height: H,
                }}
              />
            ))}
          </View>
        </ScrollView>
      </View>

      <Text size="footnote" color="text" tabular>
        {summary}
      </Text>
      <Text size="caption" color="textFaint">
        {strings.hint}
      </Text>
    </View>
  );
}
