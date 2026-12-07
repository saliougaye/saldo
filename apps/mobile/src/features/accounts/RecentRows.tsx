import {
  type Account,
  type Category,
  type CurrencyCode,
  type Transaction,
  transactionRow,
} from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { Card } from '../../components/Card';
import { IconBox, ListRow } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { GroupHead } from './GroupHead';

/**
 * «Ultime transazioni» of an account detail (mockup `.dlist`): the newest rows in or out of it, each with its
 * category icon and «15 nov · Rimborsi», an income in green. A transfer has a direction here, since the screen is
 * the account: money landing in it reads «+», money leaving it «−». «Tutte le transazioni ›» closes the list.
 */
export function RecentRows({
  account,
  accounts,
  categories,
  rows,
  currency,
  onSeeAll,
  bare = false,
}: {
  account: Account;
  accounts: readonly Account[];
  categories: readonly Category[];
  rows: readonly Transaction[];
  currency: CurrencyCode;
  /** «Tutte le transazioni ›» under the rows: the Transactions tab on this account. */
  onSeeAll?: () => void;
  /** Inside the detail's card, so no card of its own. */
  bare?: boolean;
}) {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const body = (
    <>
      <GroupHead title={t('accounts.lastTransactions')} />
      <View style={{ marginTop: 4 }}>
        {rows.length === 0 ? (
          <Text color="textMuted" style={{ paddingVertical: 12 }}>
            {t('transactions.empty')}
          </Text>
        ) : (
          rows.map((tx) => {
            const row = transactionRow(tx, {
              category: (id) => categoryById.get(id),
              accountName: (accountId) =>
                accounts.find((candidate) => candidate.id === accountId)?.name ?? '',
              kindLabel: (kind) => t(`kinds.${kind}`),
              viewpointAccountId: account.id,
            });
            const label =
              tx.kind === 'transfer'
                ? t(`kinds.${tx.kind}`).toLocaleLowerCase(locale)
                : row.subtitle;
            const incoming = tx.kind === 'income';
            return (
              <ListRow
                key={tx.id}
                title={row.title}
                subtitle={`${formatDayMonth(tx.date, locale)} · ${label}`}
                leading={
                  <IconBox
                    name={row.icon as IconName}
                    colour={theme.categoryColor(row.colorIndex)}
                    small
                  />
                }
                onPress={() =>
                  router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                }
                trailing={
                  <AmountText
                    plain
                    flat
                    align="end"
                    minor={row.amount.minor}
                    currency={currency}
                    locale={locale}
                    signDisplay={row.amount.signDisplay}
                    color={incoming ? 'positive' : undefined}
                  />
                }
              />
            );
          })
        )}
      </View>
      {onSeeAll === undefined ? null : (
        <Pressable
          testID="account-see-all"
          accessibilityRole="button"
          accessibilityLabel={t('home.allTransactions')}
          onPress={onSeeAll}
          hitSlop={8}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            alignSelf: 'flex-start',
            paddingVertical: 10,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text size="footnote" weight="medium">
            {t('home.allTransactions')}
          </Text>
          <Icon name="chevR" size={14} color={theme.palette.textMuted} />
        </Pressable>
      )}
    </>
  );
  return bare ? <View>{body}</View> : <Card style={{ paddingBottom: 6 }}>{body}</Card>;
}
