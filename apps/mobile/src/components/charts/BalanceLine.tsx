import { type CurrencyCode, getCurrency, type LocalDate } from '@saldo/core';
import { formatMajor, formatMonthLong, formatPeriodTick } from '@saldo/i18n';
import { balanceLineGeometry } from '@saldo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';
import { Circle, Line, Path, Svg, Text as SvgText } from 'react-native-svg';
import { useHiddenMoney } from '../../features/hidden/hiddenAmounts';
import { MASK } from '../../features/hidden/mask';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { CHART_FONT, CHART_FONT_MEDIUM } from './chartText';

export interface BalanceLineProps {
  /** One balance for each month end, the oldest first. */
  points: readonly number[];
  /** The month end of each point (`monthEndDates`). */
  months: readonly LocalDate[];
  /** The line and the area: the account colour, or the ink for the net worth; `accent` when the last point < 0. */
  colour: string;
  currency: CurrencyCode;
  /** The first width, before the chart measures the room it has (mockup: 302 in the worth card, 326 in a detail). */
  width: number;
  /** 130 in the worth card, 120 in the detail (mockup). */
  height: number;
  /** `accounts.trendLabel` with the count: the accessibility label. */
  label: string;
  /** e.g. `account-line`: each month band gets `${testID}-month-${index}`. */
  testID?: string;
}

/**
 * The 8-month line of Conti (redesign 3.4, mockup `lineChart`): the net worth in the worth card, «Ultimi 8 mesi» in
 * an account detail. The phone has no tooltip: a tap on a month writes «Fine {mese} · {saldo}» above the chart.
 * Before a tap, that line reads the last month.
 */
export function BalanceLine({
  points,
  months,
  colour,
  currency,
  width: initialWidth,
  height,
  label,
  testID,
}: BalanceLineProps) {
  const theme = useTheme();
  const { palette } = theme;
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden, format: money } = useHiddenMoney();
  const [width, setWidth] = useState(initialWidth);
  const [picked, setPicked] = useState<number | null>(null);
  const last = points.length - 1;
  const selected = picked === null || picked > last ? last : picked;
  const geometry = balanceLineGeometry({
    series: points,
    width,
    height,
    minorDigits: getCurrency(currency).minorDigits,
  });

  const onLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.width);
    if (measured > 0 && measured !== width) setWidth(measured);
  };
  const monthEnd = (index: number) => {
    const month = months[index];
    return month === undefined
      ? ''
      : t('accounts.monthEnd', { month: formatMonthLong(month, locale) });
  };
  const balance = points[selected];

  return (
    <View testID={testID} style={{ gap: 6 }}>
      <Text size="footnote" color="textMuted" tabular numberOfLines={1}>
        {balance === undefined
          ? ' '
          : `${monthEnd(selected)} · ${money(balance, currency, locale)}`}
      </Text>
      <View onLayout={onLayout} style={{ height }}>
        <View accessible accessibilityRole="image" accessibilityLabel={label}>
          <Svg width={width} height={height}>
            {geometry.ticks.map((tick) => (
              <Line
                key={`grid-${tick.value}`}
                x1={geometry.plot.left}
                x2={geometry.plot.right}
                y1={tick.y}
                y2={tick.y}
                stroke={palette.border}
                strokeDasharray="2 3"
              />
            ))}
            {geometry.ticks.map((tick) => (
              <SvgText
                key={`tick-${tick.value}`}
                x={geometry.plot.left - 6}
                y={tick.y + 3.5}
                textAnchor="end"
                fontFamily={CHART_FONT}
                fontSize={theme.fontSize.caption}
                fill={palette.textFaint}
              >
                {hidden ? MASK : formatMajor(tick.value, currency, locale, 'negative')}
              </SvgText>
            ))}
            {geometry.area === '' ? null : (
              <Path d={geometry.area} fill={colour} fillOpacity={0.07} />
            )}
            {geometry.line === '' ? null : (
              <Path
                d={geometry.line}
                fill="none"
                stroke={colour}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {geometry.points.map((point, index) => {
              const month = months[index];
              const strong = index === last || index === selected;
              return month === undefined ? null : (
                <SvgText
                  key={`month-${month}`}
                  x={point.x}
                  y={height - 6}
                  textAnchor="middle"
                  fontFamily={strong ? CHART_FONT_MEDIUM : CHART_FONT}
                  fontSize={theme.fontSize.caption}
                  fill={strong ? palette.text : palette.textMuted}
                >
                  {formatPeriodTick(month, 'month', locale)}
                </SvgText>
              );
            })}
            {geometry.points.map((point, index) => {
              const filled = index === last || index === selected;
              return (
                <Circle
                  key={`dot-${months[index] ?? index}`}
                  cx={point.x}
                  cy={point.y}
                  r={index === selected ? 4.5 : index === last ? 3.5 : 2.5}
                  fill={filled ? colour : palette.card}
                  stroke={colour}
                  strokeWidth={1.5}
                />
              );
            })}
          </Svg>
        </View>
        {geometry.bands.map((band, index) => {
          const value = points[index];
          return (
            <Pressable
              key={`band-${months[index] ?? index}`}
              testID={testID === undefined ? undefined : `${testID}-month-${index}`}
              accessibilityRole="button"
              accessibilityLabel={
                value === undefined
                  ? monthEnd(index)
                  : `${monthEnd(index)}, ${money(value, currency, locale)}`
              }
              accessibilityState={{ selected: index === selected }}
              onPress={() => setPicked(index)}
              style={{
                position: 'absolute',
                left: Math.max(0, band.x),
                top: 0,
                width: band.width,
                height,
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
