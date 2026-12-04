import type { LocalDate } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useComposedEventHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { AddBar, useAddBarScroll } from '../../src/components/AddBar';
import { Screen } from '../../src/components/Screen';
import { BudgetAlertsGate } from '../../src/features/budgets/BudgetAlertsGate';
import { GoalAlertsGate } from '../../src/features/goals/GoalAlertsGate';
import { BudgetChips } from '../../src/features/home/BudgetChips';
import { DayFeed } from '../../src/features/home/DayFeed';
import { DevTools } from '../../src/features/home/DevTools';
import { HomeCalendar } from '../../src/features/home/HomeCalendar';
import { HomeSkeleton } from '../../src/features/home/HomeSkeleton';
import { HomeMiniRemaining, HomeSummary } from '../../src/features/home/HomeSummary';
import { PreviousCloseNote } from '../../src/features/home/PreviousCloseNote';
import { StartCard } from '../../src/features/home/StartCard';
import { useHomeData } from '../../src/features/home/useHomeData';
import { PeriodHeader } from '../../src/features/period/PeriodHeader';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { useDayNames } from '../../src/features/transactions/DaySection';
import { entering, expanding } from '../../src/theme/motion';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * Home of redesign v2 (docs/redesign.md 3.1, mockup `home-registro.html`, the phone): the summary, the budget
 * chips, the week that opens to the month, the list by day, and the add bar that becomes the floating button.
 */
export default function HomeTab() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { today, period, shift } = usePeriod();
  const data = useHomeData();
  const { dayName } = useDayNames(today);

  // The chosen day belongs to the period it was chosen in: another period starts with none.
  const [choice, setChoice] = useState<{ start: LocalDate; day: LocalDate } | null>(null);
  const selectedDay = choice !== null && choice.start === period.range.start ? choice.day : null;
  const selectDay = (day: LocalDate | null) =>
    setChoice(day === null ? null : { start: period.range.start, day });

  // The add bar folds on scroll, and the compact «Rimasto» shows once the big one has gone. Both on the UI thread.
  const addBar = useAddBarScroll();
  const scrollY = useSharedValue(0);
  const threshold = useSharedValue(0);
  const track = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  const onScroll = useComposedEventHandler([addBar.onScroll, track]);

  const categoryLook = useMemo(() => {
    const looks = new Map(
      data.categories.map((category) => [
        category.id,
        { colour: theme.categoryColor(category.colorIndex), icon: category.icon as IconName },
      ]),
    );
    return (id: string) => looks.get(id);
  }, [data.categories, theme]);

  // A day before today is a date the add sheet can start on; today is its default, and a day to come is not.
  const addDate = selectedDay !== null && selectedDay < today ? selectedDay : null;
  const showAddBar = data.loaded && period.isCurrent;

  return (
    <Screen
      underTabBar
      refreshable
      onScroll={onScroll}
      overlay={
        <>
          {/* «Rimasto» only while the period runs: a closed one shows «Avanzato» in its big figure. */}
          {data.loaded && data.state === 'full' && period.isCurrent ? (
            <HomeMiniRemaining
              scrollY={scrollY}
              threshold={threshold}
              minor={data.summary.remaining}
              currency={data.currency}
            />
          ) : null}
          {showAddBar ? (
            <AddBar
              collapsed={addBar.collapsed}
              label={
                addDate === null
                  ? t('quickAdd.bar')
                  : t('home.barForDay', { day: dayName(addDate) })
              }
              recent={data.recent}
              onPress={() =>
                router.push(
                  addDate === null
                    ? '/transaction/add'
                    : { pathname: '/transaction/add', params: { date: addDate } },
                )
              }
              onPressRecent={(where) =>
                router.push({ pathname: '/transaction/add', params: { where } })
              }
            />
          ) : null}
        </>
      }
    >
      <PeriodHeader showProfile />

      {!data.loaded ? (
        <HomeSkeleton />
      ) : (
        <>
          {data.previousClose === null ? null : (
            <Animated.View entering={entering(0)}>
              <PreviousCloseNote
                close={data.previousClose}
                today={today}
                currency={data.currency}
                onReview={() => shift(-1)}
              />
            </Animated.View>
          )}

          <Animated.View
            entering={entering(0)}
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;
              threshold.set(y + height / 2);
            }}
          >
            <HomeSummary
              state={data.state}
              summary={data.summary}
              usualGap={data.usualGap}
              current={period.isCurrent}
              currency={data.currency}
            />
          </Animated.View>

          <Animated.View entering={entering(1)}>
            <BudgetChips
              views={data.budgets}
              suggestions={data.suggestions}
              categories={data.categories}
              currency={data.currency}
            />
          </Animated.View>

          <Animated.View entering={entering(1)} layout={expanding}>
            <HomeCalendar
              days={data.days}
              today={today}
              current={period.isCurrent}
              perDay={data.perDay}
              currency={data.currency}
              selectedDay={selectedDay}
              onSelectDay={selectDay}
              category={categoryLook}
            />
          </Animated.View>

          {data.start.show ? (
            <Animated.View entering={entering(2)} layout={expanding}>
              <StartCard start={data.start} onHide={data.hideStart} />
            </Animated.View>
          ) : null}

          <Animated.View entering={entering(2)} layout={expanding}>
            <DayFeed
              byDay={data.byDay}
              today={today}
              selectedDay={selectedDay}
              onClearDay={() => selectDay(null)}
              categories={data.categories}
              accounts={data.accounts}
              currency={data.currency}
              emptyText={!data.start.show}
            />
          </Animated.View>
        </>
      )}

      <DevTools />
      {/* An empty `views` before the query answers is not "no budget over its limit". */}
      {data.loaded ? <BudgetAlertsGate views={data.budgets} /> : null}
      {data.loaded ? <GoalAlertsGate views={data.goalViews} /> : null}
      {/* The add bar floats over the end of the list: the last row stays above it. */}
      {showAddBar ? <View style={{ height: theme.layout.fabSize }} /> : null}
    </Screen>
  );
}
