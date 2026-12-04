import {
  type Category,
  type CurrencyCode,
  type Cycle,
  type FilterLookup,
  type LocalDate,
  matchesInOtherPeriods,
  type PeriodDef,
  type TransactionFilters,
  transactionRow,
} from '@saldo/core';
import { formatCycleRange, formatDayMonth } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AmountText } from '../../components/AmountText';
import { IconBox, ListRow } from '../../components/ListRow';
import { useTransactionsInRangeQuery } from '../../db/hooks';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { appearing } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** How many other periods show, and how many rows under each one (docs/redesign.md 3.2, W11). */
const PERIODS = 3;
const ROWS = 3;

/** Every date that a LocalDate can hold: the query reads the whole ledger. */
const FIRST: LocalDate = '0000-01-01';
const LAST: LocalDate = '9999-12-31';

export interface OtherPeriodsProps {
  filters: TransactionFilters;
  lookup: FilterLookup;
  def: PeriodDef;
  /** The period on screen, which has no match. */
  exclude: Cycle;
  today: LocalDate;
  categories: readonly Category[];
  currency: CurrencyCode;
  /** Moves the screen to that period; the filters stay. */
  onPeriod: (range: Cycle) => void;
  onRow: (id: string) => void;
}

/**
 * «No results» with a search text (mockup `noResults`): the other periods where the same search and filters
 * find rows, newest first, each with its count and its newest rows. It mounts only in that state, so the
 * query of the whole ledger runs only then.
 */
export function OtherPeriods({
  filters,
  lookup,
  def,
  exclude,
  today,
  categories,
  currency,
  onPeriod,
  onRow,
}: OtherPeriodsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { rows, loaded } = useTransactionsInRangeQuery(FIRST, LAST);

  const periods = useMemo(
    () =>
      matchesInOtherPeriods({
        txs: rows,
        filters,
        lookup,
        def,
        exclude,
        limit: PERIODS,
        rowLimit: ROWS,
      }),
    [rows, filters, lookup, def, exclude],
  );

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );

  if (!loaded || periods.length === 0) return null;

  return (
    <Animated.View entering={appearing} style={{ gap: 10 }}>
      <Text size="footnote" color="textMuted" style={{ paddingHorizontal: 4 }}>
        {t('transactions.otherPeriods', { query: filters.query.trim() })}
      </Text>
      {periods.map((entry) => (
        <View
          key={entry.range.start}
          style={{
            borderWidth: 1,
            borderColor: theme.palette.border,
            borderRadius: theme.radii.button,
            overflow: 'hidden',
          }}
        >
          <Pressable
            testID={`transactions-other-period-${entry.range.start}`}
            accessibilityRole="button"
            onPress={() => onPeriod(entry.range)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              minHeight: theme.layout.minHitTarget,
              paddingHorizontal: 14,
              borderBottomWidth: 1,
              borderBottomColor: theme.palette.border,
              backgroundColor: pressed ? theme.palette.raised : 'transparent',
            })}
          >
            <Text size="choice" weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>
              {formatCycleRange(entry.range, locale, today)}
            </Text>
            <Text size="choice" color="textMuted">
              {t('transactions.periodCount', { count: entry.count })}
            </Text>
            <View style={{ marginStart: 'auto' }}>
              <Icon name="chevR" size={14} color={theme.palette.textMuted} />
            </View>
          </Pressable>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
            {entry.rows.map((tx) => {
              const row = transactionRow(tx, {
                category: (id) => categoryById.get(id),
                accountName: lookup.accountName,
                kindLabel: (kind) => t(`kinds.${kind}`),
                viewpointAccountId: filters.accountId,
              });
              return (
                <ListRow
                  key={tx.id}
                  testID={`transactions-other-row-${tx.id}`}
                  title={row.title}
                  subtitle={`${formatDayMonth(tx.date, locale)} · ${row.subtitle}`}
                  leading={
                    <IconBox
                      name={row.icon as IconName}
                      colour={theme.categoryColor(row.colorIndex)}
                      small
                    />
                  }
                  onPress={() => onRow(tx.id)}
                  trailing={
                    <AmountText
                      plain
                      align="end"
                      minor={row.amount.minor}
                      currency={currency}
                      locale={locale}
                      signDisplay={row.amount.signDisplay}
                      color={row.amount.muted ? 'textMuted' : undefined}
                    />
                  }
                />
              );
            })}
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
