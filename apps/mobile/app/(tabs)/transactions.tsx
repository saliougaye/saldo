import {
  type DayGroup,
  EMPTY_FILTERS,
  type FilterLookup,
  filtersFromParams,
  filterTransactions,
  type Transaction,
  type TransactionFilters,
  type TransactionRowDeps,
  touchesClosedGoal,
  transactionFacets,
  transactionRow,
} from '@saldo/core';
import { formatCycleRange, formatDayMonth, formatMoney } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { router as routerApi, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AddBar, useAddBarScroll } from '../../src/components/AddBar';
import { AmountText } from '../../src/components/AmountText';
import { EmptyState } from '../../src/components/EmptyState';
import { IconBox, ListRow } from '../../src/components/ListRow';
import { Screen } from '../../src/components/Screen';
import { useToast } from '../../src/components/Toast';
import { useRepositories } from '../../src/db/DatabaseProvider';
import {
  useAccountsQuery,
  useCategoriesQuery,
  useSettings,
  useTags,
  useTagUsage,
  useTransactionsInRangeQuery,
} from '../../src/db/hooks';
import { addBarRecent } from '../../src/features/home/addBarRecent';
import { PeriodHeader } from '../../src/features/period/PeriodHeader';
import { usePeriod } from '../../src/features/period/PeriodProvider';
import { RecurrencesCard } from '../../src/features/recurrences/RecurrencesCard';
import { DaySection } from '../../src/features/transactions/DaySection';
import { FilterSheet } from '../../src/features/transactions/FilterSheet';
import { activeFilterCount, FilterTokens } from '../../src/features/transactions/FilterTokens';
import { OtherPeriods } from '../../src/features/transactions/OtherPeriods';
import { SwipeRow } from '../../src/features/transactions/SwipeRow';
import { TransactionsSkeleton } from '../../src/features/transactions/TransactionsSkeleton';
import { transactionsList } from '../../src/features/transactions/transactionsList';
import { UpcomingRow } from '../../src/features/transactions/UpcomingRow';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Icon } from '../../src/theme/Icon';
import { appearing, leaving, reflowing } from '../../src/theme/motion';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * Transactions of redesign v2 (docs/redesign.md 3.2, mockup `transazioni.html`, the phone of `Confirmed`): the
 * search and «Filtri» with the facets of the web, the active filters as tokens, the summary line, and the list by
 * day with the signed net. A tap on a row opens its edit sheet; a delete has no confirm window, only «Annulla».
 */
export default function TransactionsTab() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const repos = useRepositories();
  const toast = useToast();
  const settings = useSettings();
  const { accounts, loaded: accountsLoaded } = useAccountsQuery();
  const { rows: categories, loaded: categoriesLoaded } = useCategoriesQuery();
  const tags = useTags();
  const tagUsage = useTagUsage();
  const { today, def, period, goToPeriod } = usePeriod();
  const currency = settings?.currency ?? 'EUR';

  // Filters arrive as route params — from "Ultime transazioni" on an account, and from the excluded
  // line on Statistics (§5.7). They seed the filter rather than opening a different screen, so
  // clearing them leaves you in the list you are already reading.
  const { accountId, direction, onlyExcluded } = useLocalSearchParams<{
    accountId?: string;
    direction?: string;
    onlyExcluded?: string;
  }>();
  const [filters, setFilters] = useState<TransactionFilters>(() =>
    filtersFromParams({ accountId, direction, onlyExcluded }),
  );

  // This is a tab, so it is mounted once and never again: the state initialiser above only ever
  // sees the params of whichever link happened to open the app's first visit here. Every later
  // link has to be picked up as it arrives — and then spent, because leaving the params in place
  // would make a second tap on the same link read as "nothing changed" and quietly do nothing.
  useEffect(() => {
    if (!accountId && !direction && !onlyExcluded) return;
    setFilters(filtersFromParams({ accountId, direction, onlyExcluded }));
    routerApi.setParams({ accountId: undefined, direction: undefined, onlyExcluded: undefined });
  }, [accountId, direction, onlyExcluded]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [upcomingOpen, setUpcomingOpen] = useState(false);

  // The upcoming fold holds what is dated after today inside the period (§5.12, §6.15).
  const { rows, loaded: rowsLoaded } = useTransactionsInRangeQuery(
    period.range.start,
    period.range.end,
  );
  // Rows need their names: before accounts and categories answer they would paint as "—".
  const loaded = rowsLoaded && accountsLoaded && categoriesLoaded;

  const lookup = useMemo<FilterLookup>(() => {
    const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
    const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
    const parents = new Map(categories.map((category) => [category.id, category.parentId]));
    return {
      accountName: (id) => accountNames.get(id) ?? '',
      categoryName: (id) => categoryNames.get(id) ?? '',
      categoryParentId: (id) => parents.get(id) ?? null,
    };
  }, [accounts, categories]);

  // The tags in the order the tag filter has always used: the most used first.
  const orderedTags = useMemo(
    () => [...tags].sort((a, b) => (tagUsage.get(b.id) ?? 0) - (tagUsage.get(a.id) ?? 0)),
    [tags, tagUsage],
  );

  const filtered = useMemo(
    () => filterTransactions(rows, filters, lookup),
    [rows, filters, lookup],
  );
  const facets = useMemo(
    () =>
      transactionFacets({
        txs: rows,
        filters,
        lookup,
        today,
        accountIds: accounts.map((account) => account.id),
        tagIds: orderedTags.map((tag) => tag.id),
      }),
    [rows, filters, lookup, today, accounts, orderedTags],
  );
  // §5.12: the list is what happened. What is still to come is folded behind one row, because a
  // list that opens on next week's rent reads as a list of things you already did.
  const { groups, totals, upcoming, upcomingNet, showCount } = useMemo(
    () => transactionsList(filtered, today),
    [filtered, today],
  );
  // The add bar of Home, here too (mockup `transazioni.html`): it folds to the floating button on scroll.
  const addBar = useAddBarScroll();
  const recent = useMemo(() => addBarRecent(rows, categories, today), [rows, categories, today]);

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const tagById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);

  // The list reads from the account the filter selects, which is what gives a transfer its
  // direction: money leaving that account is "−", money landing in it is "+". With no account
  // selected a transfer moves nothing the list is about, so it shows unsigned (§5.3).
  const rowDeps = useMemo<TransactionRowDeps>(
    () => ({
      category: (id) => categoryById.get(id),
      accountName: lookup.accountName,
      kindLabel: (kind) => t(`kinds.${kind}`),
      viewpointAccountId: filters.accountId,
    }),
    [categoryById, lookup, t, filters.accountId],
  );

  const openEdit = (id: string) =>
    router.push({ pathname: '/transaction/edit/[id]', params: { id } });

  // No confirm window: the row leaves at once and the toast offers «Annulla» (docs/redesign.md 3.2).
  const remove = (tx: Transaction, name: string) => {
    // A row of a closed goal stays: its pocket must remain at zero (§5.14).
    if (touchesClosedGoal(tx, accounts)) {
      toast.show(t('goals.closedLocked'));
      return;
    }
    repos.transactions.remove(tx.id);
    toast.show(
      tx.recurrenceId === null
        ? t('transactions.deleted', { name })
        : t('transactions.deletedOccurrence'),
      { label: t('common.undo'), onPress: () => repos.transactions.restore(tx.id) },
    );
  };

  const empty = loaded && rows.length === 0;
  const noResults = loaded && rows.length > 0 && filtered.length === 0;
  const filterCount = activeFilterCount(filters);
  const query = filters.query.trim();

  /**
   * One row of the list. A row of «In arrivo» has its date first in the subtitle, since it sits in the box and not
   * under a day (mockup: «21 nov · Formazione»).
   */
  const txRow = (tx: Transaction, withDate = false) => {
    const row = transactionRow(tx, rowDeps);
    const rowTags = tx.tagIds.flatMap((id) => {
      const tag = tagById.get(id);
      return tag === undefined ? [] : [`#${tag.name}`];
    });
    const subtitle = [
      ...(withDate ? [formatDayMonth(tx.date, locale)] : []),
      [row.subtitle, ...rowTags].join(' '),
      ...(tx.excludeFromTotals ? [t('transactions.excludedMark')] : []),
    ].join(' · ');
    return (
      <Animated.View key={tx.id} layout={reflowing} entering={appearing} exiting={leaving}>
        <SwipeRow
          testID={`transactions-row-${tx.id}`}
          inCard={withDate}
          editLabel={t('common.edit')}
          deleteLabel={t('common.delete')}
          onPress={() => openEdit(tx.id)}
          onEdit={() => openEdit(tx.id)}
          onDelete={() => remove(tx, row.title)}
        >
          <ListRow
            title={row.title}
            subtitle={subtitle}
            leading={
              <IconBox
                name={row.icon as IconName}
                colour={theme.categoryColor(row.colorIndex)}
                badge={tx.recurrenceId === null ? undefined : 'repeat'}
              />
            }
            // In the «In arrivo» box every row is to come: the box says it, not a rule on each row.
            upcoming={tx.date > today && !withDate}
            trailing={
              <AmountText
                plain
                flat
                align="end"
                minor={row.amount.minor}
                currency={currency}
                locale={locale}
                signDisplay={row.amount.signDisplay}
                color={row.amount.muted || tx.excludeFromTotals ? 'textMuted' : undefined}
              />
            }
          />
        </SwipeRow>
      </Animated.View>
    );
  };

  /** One day of the list. */
  const dayGroup = (group: DayGroup<Transaction>) => (
    <DaySection
      key={group.date}
      date={group.date}
      items={group.items}
      today={today}
      currency={currency}
      testID={`transactions-group-${group.date}`}
      hideable={false}
    >
      {group.items.map((tx) => txRow(tx))}
    </DaySection>
  );

  return (
    <>
      {/*
        The whole screen scrolls, so a pull anywhere on it syncs (§8.5) — with the list as its own
        scroll view under a fixed header, only a pull on the list did. The period, the search and
        the filters stay pinned (§6.2) as child 0.
      */}
      <Screen
        underTabBar
        refreshable
        stickyHeaderIndices={[0]}
        keyboardDismissMode="on-drag"
        onScroll={addBar.onScroll}
        overlay={
          loaded ? (
            <AddBar
              testID="transactions-add-bar"
              collapsed={addBar.collapsed}
              label={t('quickAdd.bar')}
              recent={recent}
              onPress={() => router.push('/transaction/add')}
              onPressRecent={(where) =>
                router.push({ pathname: '/transaction/add', params: { where } })
              }
            />
          ) : null
        }
      >
        <View
          style={{
            backgroundColor: theme.palette.bg,
            // Edge to edge, so the rows scrolling under it are covered in the screen padding too.
            marginHorizontal: -theme.layout.screenPaddingX,
            paddingHorizontal: theme.layout.screenPaddingX,
            paddingBottom: 6,
          }}
        >
          {/*
            The gap lives one level down: a sticky header's own style is moved onto the wrapper
            React Native puts around it, and the wrapper has a single child, so a gap here spaced
            nothing.
          */}
          <View style={{ gap: theme.layout.cardGap }}>
            <PeriodHeader hideAmounts={false} />
            {empty ? null : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <SearchField
                  value={filters.query}
                  onChange={(value) => setFilters({ ...filters, query: value })}
                />
                <FiltersButton count={filterCount} onPress={() => setSheetOpen(true)} />
              </View>
            )}
            <FilterTokens
              filters={filters}
              onChange={setFilters}
              accounts={accounts}
              categories={categories}
              tags={tags}
            />
            {!loaded || empty ? null : (
              <SummaryLine
                text={t(
                  totals.income > 0
                    ? 'transactions.filteredTotalMixed'
                    : 'transactions.filteredTotal',
                  {
                    count: totals.count,
                    spent: formatMoney(totals.expense, currency, locale),
                    income: formatMoney(totals.income, currency, locale),
                  },
                )}
                spent={formatMoney(totals.expense, currency, locale)}
                income={totals.income > 0 ? formatMoney(totals.income, currency, locale) : null}
              />
            )}
          </View>
        </View>

        <RecurrencesCard />

        {!loaded ? (
          // At once, not behind `useDelayed`: the header and the filters are already up, and an
          // empty band under them read as a broken screen on every app open. The blocks sit where
          // the rows land, so a fast answer fills them in rather than flashing.
          <TransactionsSkeleton />
        ) : empty ? (
          // One state for "nothing ever" and "nothing this period": telling them apart would
          // cost a query, and the copy is written to be true in both.
          <EmptyState
            kind="yet"
            ghost="row"
            title={t('transactions.empty')}
            body={t('transactions.emptyBody')}
            action={{
              label: t('transactions.quickAddTitle'),
              onPress: () => router.push('/transaction/add'),
            }}
            secondary={{
              label: t('transactions.importCsv'),
              onPress: () => router.push('/profile/import'),
            }}
            primary={{ secondary: { prompt: t('transactions.importCsvPrompt') } }}
          />
        ) : noResults ? (
          <>
            <EmptyState
              kind="noMatch"
              icon="search"
              title={t('transactions.noResultsIn', {
                period: formatCycleRange(period.range, locale, today),
              })}
              body={t('transactions.noResultsBody')}
              action={{
                label: t('transactions.resetFilters'),
                onPress: () => setFilters(EMPTY_FILTERS),
              }}
            />
            {query.length === 0 ? null : (
              <OtherPeriods
                filters={filters}
                lookup={lookup}
                def={def}
                exclude={period.range}
                today={today}
                categories={categories}
                currency={currency}
                onPeriod={goToPeriod}
                onRow={openEdit}
              />
            )}
          </>
        ) : (
          <View>
            {upcoming.length === 0 ? null : (
              <Animated.View layout={reflowing} entering={appearing} exiting={leaving}>
                <UpcomingRow
                  count={upcoming.length}
                  net={upcomingNet}
                  currency={currency}
                  locale={locale}
                  open={upcomingOpen}
                  onToggle={() => setUpcomingOpen(!upcomingOpen)}
                >
                  {/* Inside the box, soonest first, each with its date (mockup «In arrivo»). */}
                  {upcomingOpen ? upcoming.map((tx) => txRow(tx, true)) : null}
                </UpcomingRow>
              </Animated.View>
            )}
            {groups.length === 0 ? (
              // Every row of the period is after today: the fold above holds them all.
              <Text
                size="footnote"
                color="textMuted"
                style={{ paddingVertical: 18, paddingHorizontal: 12 }}
              >
                {t('transactions.nothingSoFar')}
              </Text>
            ) : (
              groups.map(dayGroup)
            )}
          </View>
        )}
        {/* The add bar floats over the end of the list: the last row stays above it. */}
        <View style={{ height: theme.layout.fabSize }} />
      </Screen>

      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={setFilters}
        facets={facets}
        count={showCount}
        currency={currency}
        accounts={accounts}
        categories={categories}
        tags={orderedTags}
      />
    </>
  );
}

/** The search of the tab (mockup `.sbox` on the phone): a magnifier and the text. */
function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: theme.layout.minHitTarget,
        paddingStart: 12,
        paddingEnd: 6,
        borderRadius: theme.radii.button,
        borderWidth: 1,
        borderColor: theme.palette.border,
        backgroundColor: theme.palette.card,
      }}
    >
      <Icon name="search" size={15} color={theme.palette.textFaint} />
      <TextInput
        testID="transactions-search"
        accessibilityLabel={t('transactions.searchPlaceholder')}
        placeholder={t('transactions.searchPlaceholder')}
        placeholderTextColor={theme.palette.textFaint}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        autoCorrect={false}
        // The system's own ✕ (iOS): the strings have no label for a button of ours.
        clearButtonMode="while-editing"
        style={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          color: theme.palette.text,
          fontFamily: 'Geist_400Regular',
          fontSize: theme.fontSize.body,
        }}
      />
    </View>
  );
}

/** «Filtri» beside the search (mockup `.fbtn`), with the number of active filters as a badge. */
function FiltersButton({ count, onPress }: { count: number; onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      testID="transactions-filters"
      accessibilityRole="button"
      accessibilityLabel={
        count === 0 ? t('transactions.filters') : t('transactions.filtersCount', { count })
      }
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: theme.layout.minHitTarget,
        paddingHorizontal: 12,
        borderRadius: theme.radii.button,
        borderWidth: 1,
        borderColor: theme.palette.border,
        backgroundColor: theme.palette.card,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <Text size="control">{t('transactions.filters')}</Text>
      {count === 0 ? null : (
        <Animated.View
          entering={appearing}
          exiting={leaving}
          style={{
            minWidth: 18,
            height: 18,
            paddingHorizontal: 5,
            borderRadius: theme.radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.palette.accent,
          }}
        >
          <Text size="caption" weight="semibold" color="onAccent" tabular>
            {count}
          </Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

/**
 * «36 voci · 1566,99 € di uscite, 2310,00 € di entrate» (mockup `.sumline`): the amounts in ink and semibold, the
 * income in green. The sentence comes whole from the catalog, so each amount is found in it and drawn on its own.
 */
function SummaryLine({
  text,
  spent,
  income,
}: {
  text: string;
  spent: string;
  income: string | null;
}) {
  const marks = [
    { value: spent, color: 'text' as const },
    ...(income === null ? [] : [{ value: income, color: 'positive' as const }]),
  ];
  const parts: { text: string; color?: 'text' | 'positive' }[] = [];
  let rest = text;
  for (const mark of marks) {
    const at = rest.indexOf(mark.value);
    if (at < 0) continue;
    parts.push({ text: rest.slice(0, at) }, { text: mark.value, color: mark.color });
    rest = rest.slice(at + mark.value.length);
  }
  parts.push({ text: rest });
  return (
    <Text size="footnote" color="textMuted" testID="transactions-summary">
      {parts.map((part, index) =>
        part.color === undefined ? (
          part.text
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one sentence, in a fixed order
          <Text key={index} size="footnote" weight="semibold" color={part.color} tabular>
            {part.text}
          </Text>
        ),
      )}
    </Text>
  );
}
