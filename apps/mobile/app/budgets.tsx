import { budgetViews, previousPeriods } from '@saldo/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../src/components/Card';
import { EmptyState } from '../src/components/EmptyState';
import { Screen } from '../src/components/Screen';
import { BackButton } from '../src/components/ScreenHeader';
import { useDelayed } from '../src/components/useDelayed';
import {
  useBudgetsQuery,
  useCategories,
  useSettings,
  useTransactionsInRangeQuery,
} from '../src/db/hooks';
import { GroupHead } from '../src/features/accounts/GroupHead';
import { BudgetDetailSheet } from '../src/features/budgets/BudgetDetailSheet';
import { BudgetRow } from '../src/features/budgets/BudgetRow';
import { BudgetsSkeleton } from '../src/features/budgets/BudgetsSkeleton';
import { useHiddenMoney } from '../src/features/hidden/hiddenAmounts';
import { usePeriod } from '../src/features/period/PeriodProvider';
import { HeadLink } from '../src/features/profile/HeadLink';
import { useAppLocale } from '../src/i18n/useAppLocale';
import { Text } from '../src/theme/Text';
import { useTheme } from '../src/theme/ThemeProvider';

/** The carry of a rollover budget can reach back this far (§5.8). */
const CARRY_LOOKBACK = 12;

/** §6.4, redesign v2 (mockup `budget`): one card with a row for each budget. */
export default function BudgetsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { format: money } = useHiddenMoney();
  const locale = useAppLocale();
  const settings = useSettings();
  const { rows: budgets, loaded: budgetsLoaded } = useBudgetsQuery();
  const categories = useCategories();
  const { today, def, period } = usePeriod();
  const currency = settings?.currency ?? 'EUR';
  // Home's target card opens a budget here (§5.13): the detail sheet belongs to this screen.
  const { open, back } = useLocalSearchParams<{ open?: string; back?: string }>();
  const [openId, setOpenId] = useState<string | null>(open ?? null);

  const start =
    previousPeriods(def, period.range, CARRY_LOOKBACK).at(-1)?.start ?? period.range.start;
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(start, period.range.end);
  // A budget's spent sums these rows: before they land, every card would read 0.
  const loaded = budgetsLoaded && rowsLoaded;
  const slow = useDelayed(!loaded);

  const views = useMemo(
    () =>
      budgetViews({
        budgets,
        categories,
        transactions: rows,
        period: period.range,
        def,
        today,
      }),
    [budgets, categories, rows, period.range, def, today],
  );

  const create = () => router.push('/budget/new');

  return (
    <Screen refreshable>
      {/* «‹ Profilo» from the menu (mockup); the plain disc from Home, which opens it too. */}
      <BackButton label={back === 'profile' ? t('profile.title') : undefined} />
      <Text size="display" weight="semibold" tracking="tighter">
        {t('budgets.title')}
      </Text>

      {!loaded ? (
        // Never the empty state before the query answers: an existing budget list would open on
        // it and collapse a frame later.
        slow ? (
          <BudgetsSkeleton />
        ) : null
      ) : views.length === 0 ? (
        <EmptyState
          kind="yet"
          ghost="bar"
          title={t('budgets.empty')}
          body={t('budgets.emptyBody')}
          action={{ label: t('budgets.newBudget'), onPress: create }}
        />
      ) : (
        // One card for every budget (redesign v2, mockup `budget`): «+ Nuovo budget» in its head.
        <Card>
          <GroupHead
            title={t('budgets.title')}
            trailing={
              <HeadLink
                label={t('budgets.newBudget')}
                lead="plus"
                onPress={create}
                testID="budgets-new"
              />
            }
          />
          <View style={{ marginTop: 6 }}>
            {views.map((view) => {
              const category = categories.find((row) => row.id === view.budget.categoryIds[0]);
              return (
                <BudgetRow
                  key={view.budget.id}
                  view={view}
                  colour={theme.categoryColor(category?.colorIndex ?? 9)}
                  money={(minor) => money(minor, currency, locale)}
                  onPress={() => setOpenId(view.budget.id)}
                />
              );
            })}
          </View>
        </Card>
      )}

      <BudgetDetailSheet
        visible={openId !== null}
        onClose={() => setOpenId(null)}
        view={views.find((view) => view.budget.id === openId) ?? null}
      />
    </Screen>
  );
}
