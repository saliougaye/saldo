import {
  type Account,
  addDays,
  type Category,
  type CurrencyCode,
  type DayGroup,
  type LocalDate,
  type MinorUnits,
  type Transaction,
  type TransactionRowDeps,
  transactionRow,
} from '@saldo/core';
import { formatDayMonth, formatWeekday, upperFirst } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AmountText } from '../../components/AmountText';
import { SmallButton } from '../../components/Button';
import { IconBox, ListRow } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { appearing, leaving, reflowing } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import type { HomeDays } from './useHomeData';

/** Mockup `feed`: the phone lists six days, then «Tutte le transazioni». */
const DAYS_SHOWN = 6;

/** Income minus expenses of the rows that count in totals. Transfers move nothing that Home measures. */
function dayNet(items: readonly Transaction[]): MinorUnits {
  let net = 0;
  for (const tx of items) {
    if (tx.excludeFromTotals || tx.kind === 'transfer') continue;
    net += tx.kind === 'income' ? tx.amount : -tx.amount;
  }
  return net;
}

/**
 * «Oggi», «Ieri», «Venerdì»: the title of a day group. `dayName` is the day inside a sentence, «ieri 23 nov»: the
 * filter bar, the empty line and the add bar name a chosen day with it.
 */
export function useDayNames(today: LocalDate): {
  dayTitle: (date: LocalDate) => string;
  dayName: (date: LocalDate) => string;
} {
  const { t } = useTranslation();
  const locale = useAppLocale();
  const yesterday = addDays(today, -1);
  const dayTitle = (date: LocalDate) =>
    date === today
      ? t('txForm.today')
      : date === yesterday
        ? t('txForm.yesterday')
        : upperFirst(formatWeekday(date, locale), locale);
  const dayName = (date: LocalDate) =>
    `${dayTitle(date).toLocaleLowerCase(locale)} ${formatDayMonth(date, locale)}`;
  return { dayTitle, dayName };
}

export interface DayFeedProps {
  byDay: HomeDays;
  today: LocalDate;
  selectedDay: LocalDate | null;
  onClearDay: () => void;
  categories: readonly Category[];
  accounts: readonly Account[];
  currency: CurrencyCode;
  /** False while «Per iniziare» shows: the card already says what to do with an empty period. */
  emptyText: boolean;
}

/**
 * The list of Home by day (docs/redesign.md 3.1, mockup `feed`). Without a chosen day: the last six days with
 * rows, then «Tutte le transazioni». With a chosen day: a bar that names it, and only its rows; a day after today
 * lists what is scheduled.
 */
export function DayFeed({
  byDay,
  today,
  selectedDay,
  onClearDay,
  categories,
  accounts,
  currency,
  emptyText,
}: DayFeedProps) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();

  // Home is not about one account, so a transfer here carries no sign (the shared presenter, §4).
  const rowDeps = useMemo<TransactionRowDeps>(() => {
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const accountById = new Map(accounts.map((account) => [account.id, account]));
    return {
      category: (id) => categoryById.get(id),
      accountName: (id) => accountById.get(id)?.name ?? '',
      kindLabel: (kind) => t(`kinds.${kind}`),
      viewpointAccountId: null,
    };
  }, [categories, accounts, t]);

  const { dayTitle, dayName } = useDayNames(today);

  const groups: DayGroup<Transaction>[] =
    selectedDay === null
      ? byDay.settled.slice(0, DAYS_SHOWN)
      : [...byDay.upcoming, ...byDay.settled].filter((group) => group.date === selectedDay);

  const bold = { b: <Text size="footnote" weight="medium" /> };

  return (
    <View>
      {selectedDay === null ? null : (
        <Animated.View
          entering={appearing}
          exiting={leaving}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            height: 40,
            paddingStart: 12,
            paddingEnd: 6,
            marginBottom: 6,
            borderRadius: theme.radii.input,
            backgroundColor: theme.palette.raised,
          }}
        >
          <Text
            testID="home-day-filter"
            size="footnote"
            color="textMuted"
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            <Trans
              t={t}
              i18nKey="home.onlyDay"
              values={{ day: dayName(selectedDay) }}
              components={bold}
            />
          </Text>
          <Pressable
            testID="home-all-days"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClearDay}
            style={({ pressed }) => ({
              marginStart: 'auto',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              height: 28,
              paddingHorizontal: 10,
              borderRadius: theme.radii.pill,
              borderWidth: 1,
              borderColor: theme.palette.border,
              backgroundColor: theme.palette.surface,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <Text size="figureNote">{t('home.allDays')}</Text>
            <Icon name="x" size={12} color={theme.palette.textMuted} />
          </Pressable>
        </Animated.View>
      )}

      {groups.length === 0 ? (
        selectedDay !== null ? (
          <Text
            size="footnote"
            color="textMuted"
            style={{ paddingVertical: 18, paddingHorizontal: 12 }}
          >
            <Trans
              t={t}
              i18nKey={selectedDay > today ? 'home.emptyFutureDay' : 'home.emptyDay'}
              values={{ day: dayName(selectedDay) }}
              components={bold}
            />
          </Text>
        ) : emptyText ? (
          <Text color="textMuted" style={{ paddingVertical: 12, paddingHorizontal: 8 }}>
            {t('transactions.empty')}
          </Text>
        ) : null
      ) : (
        groups.map((group) => (
          <Animated.View
            key={group.date}
            layout={reflowing}
            entering={appearing}
            exiting={leaving}
            style={{ marginTop: 8 }}
          >
            <View
              testID={`home-group-${group.date}`}
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                gap: 8,
                paddingTop: 8,
                paddingBottom: 4,
                paddingHorizontal: 8,
              }}
            >
              <Text weight="semibold">{dayTitle(group.date)}</Text>
              <Text size="footnote" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
                {group.date > today
                  ? `${formatDayMonth(group.date, locale)} · ${t('home.upcomingTag')}`
                  : formatDayMonth(group.date, locale)}
              </Text>
              <Text size="footnote" weight="medium" tabular style={{ marginStart: 'auto' }}>
                {money(dayNet(group.items), currency, locale, 'always')}
              </Text>
            </View>
            <View style={{ paddingHorizontal: 8 }}>
              {group.items.map((tx) => {
                const row = transactionRow(tx, rowDeps);
                return (
                  <Animated.View
                    key={tx.id}
                    layout={reflowing}
                    entering={appearing}
                    exiting={leaving}
                  >
                    <ListRow
                      testID={`home-row-${tx.id}`}
                      title={row.title}
                      subtitle={row.subtitle}
                      upcoming={tx.date > today}
                      leading={
                        <IconBox
                          name={row.icon as IconName}
                          colour={theme.categoryColor(row.colorIndex)}
                          badge={tx.recurrenceId === null ? undefined : 'repeat'}
                        />
                      }
                      onPress={() =>
                        router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                      }
                      trailing={
                        <AmountText
                          plain
                          align="end"
                          minor={row.amount.minor}
                          currency={currency}
                          locale={locale}
                          signDisplay={row.amount.signDisplay}
                          color={row.amount.muted || tx.date > today ? 'textMuted' : undefined}
                        />
                      }
                    />
                  </Animated.View>
                );
              })}
            </View>
          </Animated.View>
        ))
      )}

      {selectedDay === null && byDay.settled.length > 0 ? (
        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <SmallButton
            testID="home-all-transactions"
            label={t('home.allTransactions')}
            onPress={() => router.push('/(tabs)/transactions')}
          />
        </View>
      ) : null}
    </View>
  );
}
