import type {
  Account,
  AccountDetail,
  Category,
  CurrencyCode,
  LocalDate,
  Transaction,
} from '@saldo/core';
import { formatDayMonthLong, formatLongDate } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { PrimaryButton, SecondaryButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconBox } from '../../components/ListRow';
import { Screen } from '../../components/Screen';
import { BackButton } from '../../components/ScreenHeader';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useBackLabel } from './backTo';
import { DetailHead, StateChip } from './DetailHead';
import { RecentRows } from './RecentRows';

/**
 * The read-only detail of an archived account (redesign 3.4, mockup `archDetail`): its balance on the archive day,
 * «Ripristina conto», «Vedi tutte le transazioni» and the last rows, in one card. No pencil, no figures, no line, no transfer.
 */
export function ArchivedAccountView({
  detail,
  archivedOn,
  accounts,
  categories,
  recent,
  currency,
  onRestore,
  onSeeAll,
}: {
  detail: AccountDetail;
  archivedOn: LocalDate | null;
  accounts: readonly Account[];
  categories: readonly Category[];
  recent: readonly Transaction[];
  currency: CurrencyCode;
  onRestore: () => void;
  onSeeAll: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const backLabel = useBackLabel();
  const { account, balance, lastMovement } = detail;
  const notes = [
    balance === 0 ? t('accounts.zeroBalance') : t('accounts.outOfNetWorth'),
    lastMovement === null
      ? null
      : t('accounts.lastMovement', { date: formatLongDate(lastMovement, locale) }),
  ].filter((note) => note !== null);

  return (
    <Screen refreshable>
      <BackButton label={backLabel} />
      {/* One card, as a live account's detail (mockup `archDetail`; conti G11). */}
      <Card style={{ gap: theme.layout.cardGap, backgroundColor: theme.palette.card }}>
        <DetailHead
          icon={<IconBox name={account.icon as IconName} colour={theme.palette.textFaint} />}
          name={account.name}
          subtitle={account.institution ?? t(`accountTypes.${account.type}`)}
          trailing={<StateChip label={t('accounts.archivedBadge')} />}
        />
        <View style={{ gap: 4 }}>
          <Text size="footnote" color="textMuted">
            {archivedOn === null
              ? t('accounts.balance')
              : t('accounts.balanceOn', { date: formatDayMonthLong(archivedOn, locale) })}
          </Text>
          <AmountText
            minor={balance}
            currency={currency}
            locale={locale}
            size="amountLg"
            weight="semibold"
            tracking="tightest"
            color={balance < 0 ? 'accent' : 'text'}
          />
          <Text size="footnote" color="textMuted">
            {notes.join(' ')}
          </Text>
        </View>
        {/* «Ripristina conto» in ink, «Vedi tutte le transazioni» outlined under it (mockup `.dact`). */}
        <View style={{ gap: 8 }}>
          <PrimaryButton
            testID="account-restore"
            label={t('accounts.restoreAccount')}
            onPress={onRestore}
          />
          <SecondaryButton
            testID="account-see-all"
            label={t('accounts.seeAllTransactions')}
            onPress={onSeeAll}
          />
        </View>
        <RecentRows
          bare
          account={account}
          accounts={accounts}
          categories={categories}
          rows={recent}
          currency={currency}
        />
      </Card>
    </Screen>
  );
}
