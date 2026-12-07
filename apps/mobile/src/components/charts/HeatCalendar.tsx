import { type CurrencyCode, compareLocalDate, type LocalDate, parseLocalDate } from '@saldo/core';
import { firstWeekdayFor } from '@saldo/i18n';
import { heatLevels, periodWeeks } from '@saldo/ui';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useHiddenAmounts } from '../../features/hidden/hiddenAmounts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { chartMoney } from './chartText';

const CELL_HEIGHT = 40;
const CELL_GAP = 5;
const UNDERLINE = 3;
/** Hidden mode: every day with expenses takes this middle step, so no day looks bigger than another. */
const HIDDEN_LEVEL = 2;
/** From this step up the fill is dark enough (light theme) or light enough (dark theme) to flip the text. */
const HOT_LEVEL = 3;
const STEPS = [0, 1, 2, 3, 4] as const;

export interface HeatCalendarProps {
  start: LocalDate;
  end: LocalDate;
  today: LocalDate;
  /** Minor units spent per day. */
  totals: Readonly<Record<LocalDate, number>>;
  /** The day's largest category colour (`#RRGGBB`): its underline. */
  topCategory: Readonly<Record<LocalDate, string>>;
  currency: CurrencyCode;
  selectedDay: LocalDate | null;
  onSelectDay: (date: LocalDate) => void;
  /** A day after today, or without expenses, is not a tap target: it has nothing to list. */
  disableEmpty?: boolean;
  /** The id of a day, for the end-to-end flows. */
  dayTestID?: (date: LocalDate) => string;
  strings: {
    less: string;
    more: string;
    /** Seven labels, in the order of the app's first weekday. */
    weekdays: readonly string[];
    /** The line under the calendar; empty: none. */
    hint: string;
    /** «ott», «nov»: shown on the first day of a month and on the first cell. */
    monthShort: (date: LocalDate) => string;
    dayLabel: (date: LocalDate) => string;
  };
}

/**
 * «Giorno per giorno» (docs/redesign.md 2.7, 3.3): the period as a calendar. A day is heated by its spending
 * rank, underlined by its largest category, and a tap selects it (the page lists its expenses). In hidden mode
 * every day with expenses takes the middle step and its amount reads the mask.
 */
export function HeatCalendar({
  start,
  end,
  today,
  totals,
  topCategory,
  currency,
  selectedDay,
  onSelectDay,
  disableEmpty = false,
  dayTestID,
  strings,
}: HeatCalendarProps) {
  const theme = useTheme();
  const locale = useAppLocale();
  const { hidden } = useHiddenAmounts();
  const { palette } = theme;
  const firstWeekday = firstWeekdayFor(locale);
  const weeks = useMemo(() => periodWeeks(start, end, firstWeekday), [start, end, firstWeekday]);

  const dates = weeks.flat().filter((date): date is LocalDate => date !== null);
  const heat = heatLevels(
    dates.map((date) => (compareLocalDate(date, today) > 0 ? 0 : (totals[date] ?? 0))),
  );
  const levelOf = new Map(
    dates.map((date, index) => [
      date,
      hidden ? ((totals[date] ?? 0) > 0 ? HIDDEN_LEVEL : 0) : (heat[index] ?? 0),
    ]),
  );

  return (
    <View style={{ gap: 10 }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
      >
        <Text size="caption" color="textFaint">
          {strings.less}
        </Text>
        {STEPS.map((step) => (
          <View
            key={step}
            style={{
              width: 14,
              height: 14,
              borderRadius: theme.radii.chartMark,
              backgroundColor: palette.heatmap[step],
            }}
          />
        ))}
        <Text size="caption" color="textFaint">
          {strings.more}
        </Text>
      </View>

      <View style={{ gap: CELL_GAP }}>
        <View style={{ flexDirection: 'row', gap: CELL_GAP }}>
          {strings.weekdays.map((weekday, index) => (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: the seven weekday labels repeat («M», «M») and never reorder
              key={index}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ flex: 1, alignItems: 'center' }}
            >
              <Text size="caption" color="textFaint">
                {weekday}
              </Text>
            </View>
          ))}
        </View>
        {weeks.map((week) => (
          <View
            key={week.find((date) => date !== null) ?? 'empty'}
            style={{ flexDirection: 'row', gap: CELL_GAP }}
          >
            {week.map((date, column) => {
              if (date === null) {
                // biome-ignore lint/suspicious/noArrayIndexKey: an empty slot has no identity, only a column
                return <View key={`empty-${column}`} style={{ flex: 1, height: CELL_HEIGHT }} />;
              }
              const future = compareLocalDate(date, today) > 0;
              const total = totals[date] ?? 0;
              const level = levelOf.get(date) ?? 0;
              const hot = !future && level >= HOT_LEVEL;
              const selected = date === selectedDay;
              const { day } = parseLocalDate(date);
              const showMonth = day === 1 || date === start;
              const colour = topCategory[date];
              const disabled = disableEmpty && (future || total <= 0);
              return (
                <Pressable
                  key={date}
                  testID={dayTestID?.(date)}
                  accessibilityRole="button"
                  accessibilityLabel={`${strings.dayLabel(date)} ${chartMoney(total, currency, locale, hidden)}`}
                  accessibilityState={{ selected, disabled }}
                  disabled={disabled}
                  onPress={() => onSelectDay(date)}
                  style={({ pressed }) => ({
                    flex: 1,
                    height: CELL_HEIGHT,
                    borderRadius: theme.radii.input,
                    overflow: 'hidden',
                    // The number at the top left, the month beside it on the first day (mockup `.hcell`).
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    paddingTop: 5,
                    paddingHorizontal: 6,
                    backgroundColor: future
                      ? 'transparent'
                      : palette.heatmap[level as 0 | 1 | 2 | 3 | 4],
                    borderWidth: selected ? 2 : future || date === today ? 1 : 0,
                    borderColor: selected || date === today ? palette.text : palette.border,
                    opacity: pressed ? 0.6 : 1,
                    transform: [{ scale: pressed ? 0.95 : 1 }],
                  })}
                >
                  {/* «1 nov», the month in the colour of the number: a faint grey on a mid heat could not be read.
                      A month without room on the number's line («27 nov») goes under it, whole (round 2 R1). */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 3 }}>
                    <Text
                      size="footnote"
                      tabular
                      numberOfLines={1}
                      weight={date === today ? 'medium' : 'regular'}
                      color={hot ? 'onAccent' : future ? 'textFaint' : 'text'}
                    >
                      {day}
                    </Text>
                    {showMonth ? (
                      <Text
                        size="footnote"
                        numberOfLines={1}
                        color={hot ? 'onAccent' : future ? 'textFaint' : 'text'}
                      >
                        {strings.monthShort(date)}
                      </Text>
                    ) : null}
                  </View>
                  {total > 0 && !future ? (
                    <View
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: 0,
                        height: UNDERLINE,
                        backgroundColor: colour ?? 'transparent',
                      }}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {strings.hint === '' ? null : (
        <Text size="caption" color="textFaint">
          {strings.hint}
        </Text>
      )}
    </View>
  );
}
