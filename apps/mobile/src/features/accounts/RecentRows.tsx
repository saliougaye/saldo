import { type Account, type CurrencyCode, type Transaction, transactionRow } from '@saldo/core';
import { formatDayMonth } from '@saldo/i18n';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { SmallButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { ListRow } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { GroupHead } from './GroupHead';

/**
 * «Ultime transazioni» of an account detail: the newest rows in or out of it. A transfer has a direction here,
 * since the screen is the account: money landing in it reads «+», money leaving it «−».
 */
export function RecentRows({
  account,
  accounts,
  rows,
  currency,
  onSeeAll,
}: {
  account: Account;
  accounts: readonly Account[];
  rows: readonly Transaction[];
  currency: CurrencyCode;
  /** «Tutte le transazioni» in the head: the Transactions tab on this account. */
  onSeeAll?: () => void;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  return (
    <Card style={{ paddingBottom: 6 }}>
      <GroupHead
        title={t('accounts.lastTransactions')}
        trailing={
          onSeeAll === undefined ? undefined : (
            <SmallButton label={t('home.allTransactions')} icon="chevR" onPress={onSeeAll} />
          )
        }
      />
      <View style={{ marginTop: 4 }}>
        {rows.length === 0 ? (
          <Text color="textMuted" style={{ paddingVertical: 12 }}>
            {t('transactions.empty')}
          </Text>
        ) : (
          rows.map((tx) => {
            const row = transactionRow(tx, {
              category: () => undefined,
              accountName: (accountId) =>
                accounts.find((candidate) => candidate.id === accountId)?.name ?? '',
              kindLabel: (kind) => t(`kinds.${kind}`),
              viewpointAccountId: account.id,
            });
            return (
              <ListRow
                key={tx.id}
                title={row.title}
                subtitle={formatDayMonth(tx.date, locale)}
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
                  />
                }
              />
            );
          })
        )}
      </View>
    </Card>
  );
}
