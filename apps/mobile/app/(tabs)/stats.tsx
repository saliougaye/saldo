import type { LocalDate } from '@saldo/core';
import { formatPeriodName, upperFirst } from '@saldo/i18n';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Animated from 'react-native-reanimated';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { Screen } from '../../src/components/Screen';
import { PeriodHeader } from '../../src/features/period/PeriodHeader';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { CategoryBar } from '../../src/features/stats/CategoryBar';
import { FigureCards } from '../../src/features/stats/FigureCards';
import {
  CategoryList,
  categoryAmount,
  categoryRows,
  type OpenList,
} from '../../src/features/stats/StatsLists';
import { StatsSkeleton } from '../../src/features/stats/StatsSkeleton';
import { useStatsData } from '../../src/features/stats/useStatsData';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { entering, expanding } from '../../src/theme/motion';

/**
 * Statistics of redesign v2 (docs/redesign.md 3.3, mockup `statistiche.html`, the phone): the figure cards, the
 * category filter, «Periodi», the calendar, the money flow and the donut. A forecast period shows its estimates,
 * «Periodi» and the recurrences it expects.
 */
export default function StatsTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const locale = useAppLocale();
  const { today, period, resetToCurrent } = usePeriod();
  const [categoryId, setCategoryId] = useState<string | null>(null);
  // The open list belongs to the period it was opened in: another period starts with none.
  const [list, setList] = useState<{ start: LocalDate; open: OpenList } | null>(null);
  const openList = list !== null && list.start === period.range.start ? list.open : null;
  const setOpenList = (open: OpenList) => setList({ start: period.range.start, open });
  const data = useStatsData(categoryId);

  // A forecast period is a view of Statistics only: Home and Transactions never start on a period ahead.
  const ahead = useRef(false);
  ahead.current = period.range.start > today;
  useFocusEffect(
    useCallback(
      () => () => {
        if (ahead.current) resetToCurrent();
      },
      [resetToCurrent],
    ),
  );

  const forecast = data.kind === 'forecast';
  const category = categoryId === null ? undefined : data.categories.get(categoryId);
  const openCategory = (id: string) =>
    setOpenList(
      openList?.kind === 'category' && openList.id === id ? null : { kind: 'category', id },
    );

  const body = (): ReactNode => {
    if (!data.loaded) return <StatsSkeleton />;
    if (data.empty) {
      return (
        <EmptyState
          kind="noMatch"
          icon="cal"
          title={t('stats.emptyPeriod', {
            period: upperFirst(formatPeriodName(period.range, locale, today), locale),
          })}
          body={t('stats.emptyBodyFull')}
          action={{
            label: t('stats.recordExpense'),
            onPress: () => router.push('/transaction/add'),
          }}
          secondary={{
            label: t('transactions.importCsv'),
            onPress: () => router.push('/profile/import'),
          }}
        />
      );
    }
    return (
      <>
        <Animated.View entering={entering(0)}>
          <FigureCards data={data} onOpenCategory={openCategory} />
        </Animated.View>

        {category === undefined || forecast ? null : (
          <CategoryBar
            category={category}
            amount={categoryAmount(data, category.id)}
            count={categoryRows(data, category.id, today).length}
            currency={data.currency}
            onClear={() => {
              setCategoryId(null);
              if (openList?.kind === 'category') setOpenList(null);
            }}
            onSeeExpenses={() => setOpenList({ kind: 'category', id: category.id })}
          />
        )}

        {openList?.kind === 'category' && !forecast ? (
          <Animated.View layout={expanding}>
            <Card>
              <CategoryList
                data={data}
                id={openList.id}
                today={today}
                onClose={() => setOpenList(null)}
              />
            </Card>
          </Animated.View>
        ) : null}
      </>
    );
  };

  return (
    <Screen underTabBar refreshable>
      <PeriodHeader />
      {body()}
    </Screen>
  );
}
