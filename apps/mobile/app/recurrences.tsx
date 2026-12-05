import { NEUTRAL_COLOR_INDEX, type RecurrenceListRow, recurrenceListView } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../src/components/AmountText';
import { Card } from '../src/components/Card';
import { EmptyState } from '../src/components/EmptyState';
import { IconBox, ListRow } from '../src/components/ListRow';
import { ProgressBar } from '../src/components/ProgressBar';
import { Screen } from '../src/components/Screen';
import { BackButton } from '../src/components/ScreenHeader';
import { SkeletonList } from '../src/components/Skeleton';
import { useDelayed } from '../src/components/useDelayed';
import { useAccounts, useCategories, useRecurrencesQuery, useSettings } from '../src/db/hooks';
import { useHiddenMoney } from '../src/features/hidden/hiddenAmounts';
import { usePeriod } from '../src/features/period/PeriodProvider';
import { useRecurrencesBackLabel } from '../src/features/recurrences/backLabel';
import { recurrenceTitle } from '../src/features/recurrences/recurrenceViews';
import { useAppLocale } from '../src/i18n/useAppLocale';
import { Icon } from '../src/theme/Icon';
import { Text } from '../src/theme/Text';
import { useTheme } from '../src/theme/ThemeProvider';

/**
 * Ricorrenti (§6.33, redesign 3.6): the summary of an average month, one card for each cadence, «Finite» folded
 * under them. The groups, the totals and the order are core `recurrenceListView` (A7). Every money string follows
 * hidden mode.
 */
export default function RecurrencesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const backLabel = useRecurrencesBackLabel();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const settings = useSettings();
  const categories = useCategories();
  const accounts = useAccounts();
  const { rows: recurrences, loaded } = useRecurrencesQuery();
  const slow = useDelayed(!loaded);
  const { today } = usePeriod();
  const [endedOpen, setEndedOpen] = useState(false);
  const currency = settings?.currency ?? 'EUR';

  const view = useMemo(() => recurrenceListView(recurrences, today), [recurrences, today]);
  const accountName = (id: string | null) => accounts.find((row) => row.id === id)?.name ?? '';

  const rowFor = (row: RecurrenceListRow) => {
    const { recurrence, next } = row;
    const { template } = recurrence;
    const category = categories.find((each) => each.id === template.categoryId);
    const icon = (template.kind === 'transfer' ? 'swap' : (category?.icon ?? 'grip')) as IconName;
    const colour = theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX);
    const signed = template.kind === 'income' ? template.amount : -template.amount;
    const where =
      template.kind === 'transfer'
        ? `${accountName(template.accountId)} → ${accountName(template.toAccountId)}`
        : accountName(template.accountId);
    const when =
      next === null
        ? t('recurrence.ended', {
            date: formatDayMonth(recurrence.endDate ?? today, locale),
          })
        : t('recurrence.next', { date: formatDayMonth(next, locale) });
    const monthly = recurrence.frequency === 'monthly' && recurrence.interval === 1;
    return (
      <ListRow
        key={recurrence.id}
        testID={`recurrence-${recurrence.id}`}
        title={recurrenceTitle(
          recurrence,
          (id) => categories.find((each) => each.id === id)?.name ?? '',
          t('kinds.transfer'),
        )}
        subtitle={where.length > 0 ? `${when} · ${where}` : when}
        leading={<IconBox name={icon} colour={colour} badge="repeat" />}
        trailing={
          <View style={{ alignItems: 'flex-end' }}>
            <AmountText
              align="end"
              minor={template.kind === 'transfer' ? template.amount : signed}
              currency={currency}
              locale={locale}
              signDisplay={template.kind === 'transfer' ? 'never' : 'always'}
              color={
                next === null
                  ? 'textMuted'
                  : signed > 0 && template.kind !== 'transfer'
                    ? 'positive'
                    : undefined
              }
            />
            {monthly || next === null ? null : (
              <Text size="caption" color="textFaint" tabular>
                {t('recurrence.perMonth', { amount: money(row.perMonth, currency, locale) })}
              </Text>
            )}
          </View>
        }
        chevron
        onPress={() => router.push({ pathname: '/recurrence/[id]', params: { id: recurrence.id } })}
      />
    );
  };

  const card = (key: string, head: ReactNode, rows: RecurrenceListRow[]) => (
    <Card key={key} padded={false}>
      <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingBottom: 6 }}>
        {head}
        {rows.map(rowFor)}
      </View>
    </Card>
  );

  const groupHead = (label: string, meta: string | null) => (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 8,
        paddingTop: 14,
        paddingBottom: 2,
      }}
    >
      <Text size="footnote" color="textMuted">
        {label}
      </Text>
      {meta === null ? null : (
        <Text size="caption" color="textFaint" tabular numberOfLines={1} style={{ flexShrink: 1 }}>
          {meta}
        </Text>
      )}
    </View>
  );

  const header = (
    <>
      {backLabel === undefined ? null : <BackButton label={backLabel} />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {backLabel === undefined ? <BackButton /> : null}
        <Text size="display" weight="semibold" tracking="tighter" style={{ flex: 1 }}>
          {t('recurrence.title')}
        </Text>
      </View>
    </>
  );

  if (!loaded) {
    return (
      <Screen>
        {header}
        {slow ? <SkeletonList rows={4} label={t('common.loading')} /> : null}
      </Screen>
    );
  }

  if (view.activeCount === 0 && view.ended.length === 0) {
    return (
      <Screen refreshable>
        {header}
        <EmptyState
          kind="yet"
          ghost="row"
          title={t('recurrence.empty')}
          body={t('recurrence.emptyBody')}
          // "Ripeti" lives on the transaction form (§6.33), so that is where this leads.
          action={{
            label: t('transactions.newTransaction'),
            onPress: () => router.push('/transaction/new'),
          }}
        />
      </Screen>
    );
  }

  const { summary } = view;
  return (
    <Screen refreshable>
      {header}

      <Card>
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}
        >
          <Text size="footnote" color="textMuted">
            {t('recurrence.monthlyAverage')}
          </Text>
          <Text size="caption" color="textFaint">
            {t('recurrence.count', { count: view.activeCount })}
          </Text>
        </View>
        <View style={{ marginTop: 8, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <AmountText
              minor={-summary.expense}
              currency={currency}
              locale={locale}
              size="amountMd"
              weight="semibold"
              tracking="tighter"
            />
            <Text size="footnote" color="textMuted">
              {t('recurrence.fixedExpenses')}
            </Text>
          </View>
          {summary.income > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <AmountText
                minor={summary.income}
                currency={currency}
                locale={locale}
                signDisplay="always"
                weight="semibold"
                color="positive"
              />
              <Text size="footnote" color="textMuted">
                {t('recurrence.fixedIncome')}
              </Text>
            </View>
          ) : null}
        </View>
        {summary.sharePercent === null ? null : (
          <View style={{ marginTop: 12, gap: 6 }}>
            <ProgressBar ratio={summary.sharePercent / 100} hideable />
            <Text size="caption" color="textFaint">
              {t('recurrence.shareOfIncome', { percent: summary.sharePercent })}
            </Text>
          </View>
        )}
      </Card>

      {view.groups.map((group) =>
        card(
          `${group.frequency}:${group.interval}`,
          groupHead(
            t(`recurrence.every_${group.frequency}`, { count: group.interval }),
            group.expensePerMonth > 0
              ? t('recurrence.groupMeta', {
                  amount: money(group.expensePerMonth, currency, locale),
                })
              : null,
          ),
          group.rows,
        ),
      )}

      {view.ended.length === 0
        ? null
        : card(
            'ended',
            <Pressable
              testID="recurrences-ended-toggle"
              accessibilityRole="button"
              accessibilityState={{ expanded: endedOpen }}
              accessibilityLabel={`${t('recurrence.endedSection')} · ${view.ended.length}`}
              onPress={() => setEndedOpen((open) => !open)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                minHeight: theme.layout.minHitTarget,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon
                name={endedOpen ? 'chevD' : 'chevR'}
                size={14}
                color={theme.palette.textMuted}
              />
              <Text size="footnote" color="textMuted">
                {`${t('recurrence.endedSection')} · ${view.ended.length}`}
              </Text>
            </Pressable>,
            endedOpen ? view.ended : [],
          )}

      <Text size="caption" color="textFaint" style={{ paddingHorizontal: 4 }}>
        {t('recurrence.createHint')}
      </Text>
    </Screen>
  );
}
