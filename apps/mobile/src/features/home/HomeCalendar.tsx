import type { CurrencyCode, LocalDate, PeriodDay } from '@saldo/core';
import {
  firstWeekdayFor,
  formatDayMonth,
  formatMajor,
  formatWeekday,
  upperFirst,
  weekdayLabels,
} from '@saldo/i18n';
import { heatLevels, type IconName, periodWeeks } from '@saldo/ui';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { EASE, expanding, leaving, revealing, useMotion } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { MASK } from '../hidden/mask';

/** Mockup `.is-phone .cell`: 44 pt high, 5 pt apart. */
const CELL_HEIGHT = 44;
const CELL_GAP = 5;
/** The category stack under a day. */
const STACK_HEIGHT = 2;
/** The category icons of a scheduled day, beside its number. */
const ICON_SIZE = 9;
/** Hidden mode: every day with expenses takes this middle step, so no day looks bigger than another. */
const HIDDEN_LEVEL = 2;
/** From this step up the fill is strong enough to flip the text, as `HeatCalendar` does. */
const HOT_LEVEL = 3;

export interface HomeCalendarProps {
  days: readonly PeriodDay[];
  today: LocalDate;
  /** The period on screen is the current one: only then is there a «today» ring. */
  current: boolean;
  perDay: number;
  currency: CurrencyCode;
  selectedDay: LocalDate | null;
  onSelectDay: (date: LocalDate | null) => void;
  /** Category id → colour and icon, for the stack and the scheduled icons. */
  category: (id: string) => { colour: string; icon: IconName } | undefined;
}

/**
 * The calendar of Home (docs/redesign.md 3.1, mockup `calCard` and `calendar`). Closed, it shows one week: the
 * week of the chosen day, or of today, or the first week of a closed period. Open, it shows the whole period.
 * A day up to today is heated by its spending rank and shows its spend and the stack of its categories; a day
 * after today shows what is scheduled. A tap chooses a day; a tap on the chosen day clears it.
 */
export function HomeCalendar({
  days,
  today,
  current,
  perDay,
  currency,
  selectedDay,
  onSelectDay,
  category,
}: HomeCalendarProps) {
  const theme = useTheme();
  const { palette } = theme;
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden, format: money } = useHiddenMoney();
  const { duration } = useMotion();
  const [open, setOpen] = useState(false);

  const firstWeekday = firstWeekdayFor(locale);
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  const weeks = useMemo(
    () => (first === undefined || last === undefined ? [] : periodWeeks(first, last, firstWeekday)),
    [first, last, firstWeekday],
  );
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
  const levelOf = useMemo(() => {
    const levels = heatLevels(days.map((day) => day.spent));
    return new Map(
      days.map((day, index) => [
        day.date,
        hidden ? (day.spent > 0 ? HIDDEN_LEVEL : 0) : (levels[index] ?? 0),
      ]),
    );
  }, [days, hidden]);

  const focus = selectedDay ?? (current ? today : first);
  const focusWeek = Math.max(
    0,
    weeks.findIndex((week) => week.includes(focus ?? null)),
  );
  const shown = open ? weeks : weeks.slice(focusWeek, focusWeek + 1);

  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withTiming(open ? 1 : 0, { duration: duration(200), easing: EASE }));
  }, [open, duration, turn]);
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get() * 180}deg` }],
  }));

  const dateText = (date: LocalDate) =>
    `${upperFirst(formatWeekday(date, locale), locale)} ${formatDayMonth(date, locale)}`;
  const labelOf = (day: PeriodDay) => {
    if (day.future) {
      return day.upcoming > 0
        ? t('home.dayUpcoming', {
            date: dateText(day.date),
            amount: money(day.upcoming, currency, locale),
          })
        : dateText(day.date);
    }
    return day.spent > 0
      ? t('home.daySpent', { date: dateText(day.date), amount: money(day.spent, currency, locale) })
      : t('home.dayNoExpense', { date: dateText(day.date) });
  };
  const whole = (minor: number) => (hidden ? MASK : formatMajor(minor, currency, locale, 'never'));

  return (
    <Animated.View
      layout={expanding}
      style={{
        backgroundColor: palette.surface,
        borderRadius: theme.radii.card,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: 10,
          paddingTop: 14,
          paddingHorizontal: 14,
        }}
      >
        <Text weight="semibold" tracking="tight">
          {t('home.calendar')}
        </Text>
        <Text size="footnote" color="textMuted" tabular numberOfLines={1} style={{ flexShrink: 1 }}>
          {t('home.perDay', { amount: money(perDay, currency, locale) })}
        </Text>
        <Pressable
          testID="home-calendar-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          hitSlop={12}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => ({
            marginStart: 'auto',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 2,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text size="footnote" color="textMuted">
            {open ? t('home.calendarWeek') : t('home.calendarMonth')}
          </Text>
          <Animated.View style={chevron}>
            <Icon name="chevD" size={14} color={palette.textMuted} />
          </Animated.View>
        </Pressable>
      </View>

      <View style={{ paddingTop: 10, paddingHorizontal: 10, paddingBottom: 12, gap: CELL_GAP }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: CELL_GAP }}
        >
          {weekdayLabels(locale, firstWeekday).map((weekday, index) => (
            <Text
              // biome-ignore lint/suspicious/noArrayIndexKey: the seven weekday labels never reorder
              key={index}
              size="caption"
              color="textFaint"
              numberOfLines={1}
              style={{ flex: 1, paddingStart: 6 }}
            >
              {weekday}
            </Text>
          ))}
        </View>

        {shown.map((week) => (
          <Animated.View
            key={week.find((date) => date !== null) ?? 'empty'}
            layout={expanding}
            entering={revealing}
            exiting={leaving}
            style={{ flexDirection: 'row', gap: CELL_GAP }}
          >
            {week.map((date, column) => {
              const day = date === null ? undefined : byDate.get(date);
              if (date === null || day === undefined) {
                // biome-ignore lint/suspicious/noArrayIndexKey: an empty slot has no identity, only a column
                return <View key={`empty-${column}`} style={{ flex: 1, height: CELL_HEIGHT }} />;
              }
              const level = day.future ? 0 : (levelOf.get(date) ?? 0);
              const hot = level >= HOT_LEVEL;
              const selected = date === selectedDay;
              const isToday = current && date === today;
              const number = Number(date.slice(8));
              return (
                <Pressable
                  key={date}
                  testID={`home-day-${date}`}
                  accessibilityRole="button"
                  accessibilityLabel={labelOf(day)}
                  accessibilityState={{ selected }}
                  onPress={() => onSelectDay(selected ? null : date)}
                  style={({ pressed }) => ({
                    flex: 1,
                    height: CELL_HEIGHT,
                    paddingVertical: 5,
                    paddingHorizontal: 6,
                    borderRadius: theme.radii.chipSmall,
                    // A day to come has no heat: what it shows is scheduled, not spent. A day without spending is
                    // a plain number, with no cell (mockup `primo-avvio`).
                    backgroundColor:
                      day.future || level === 0
                        ? 'transparent'
                        : palette.heatmap[level as 0 | 1 | 2 | 3 | 4],
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  })}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text
                      size="caption"
                      tabular
                      weight={isToday ? 'semibold' : 'regular'}
                      color={
                        hot ? 'onAccent' : isToday ? 'text' : day.future ? 'textFaint' : 'textMuted'
                      }
                    >
                      {number}
                    </Text>
                    {day.future ? (
                      <View style={{ flexDirection: 'row', gap: 1 }}>
                        {day.upcomingCategoryIds.map((id) => {
                          const look = category(id);
                          return look === undefined ? null : (
                            <Icon key={id} name={look.icon} size={ICON_SIZE} color={look.colour} />
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                  {(day.future ? day.upcoming : day.spent) > 0 ? (
                    <Text
                      size="caption"
                      weight={day.future ? 'regular' : 'medium'}
                      tabular
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      color={hot ? 'onAccent' : day.future ? 'textMuted' : 'text'}
                    >
                      {whole(day.future ? day.upcoming : day.spent)}
                    </Text>
                  ) : null}
                  {!day.future && day.byCategory.length > 0 ? (
                    <View
                      style={{
                        position: 'absolute',
                        left: 6,
                        right: 6,
                        bottom: 4,
                        height: STACK_HEIGHT,
                        flexDirection: 'row',
                        gap: 1,
                        borderRadius: theme.radii.chartMark,
                        overflow: 'hidden',
                      }}
                    >
                      {day.byCategory.map((part) => (
                        <View
                          key={part.categoryId}
                          style={{
                            flex: hidden ? 1 : part.amount,
                            backgroundColor: category(part.categoryId)?.colour ?? palette.barGrey,
                          }}
                        />
                      ))}
                    </View>
                  ) : null}
                  {selected || isToday || day.future ? (
                    // The ring is drawn over the cell, so a border never moves the day number.
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        borderRadius: theme.radii.chipSmall,
                        borderWidth: selected ? 2 : isToday ? 1.5 : 1,
                        borderColor: selected || isToday ? palette.text : palette.border,
                      }}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}
