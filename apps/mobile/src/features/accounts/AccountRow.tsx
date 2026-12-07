import type { CurrencyCode, OverviewRow } from '@saldo/core';
import { formatDayMonth, formatMoneyWhole } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../../components/AmountText';
import { IconBox } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

/** The height of an account row (mockup `.arow`). */
const ROW_HEIGHT = 62;

/**
 * One account of «Da spendere» or «Risparmi e investimenti» on the phone (redesign 3.4, mockup `accRow`): the
 * icon, the name and its subtitle, the balance and the period net, a chevron. No sparkline on the phone. A card in
 * debt reads «Da rimborsare» under its balance.
 */
export function AccountRow({
  row,
  currency,
  paymentName,
  onPress,
}: {
  row: OverviewRow;
  currency: CurrencyCode;
  /** The name of the account that pays a card, for «Addebito il {date} su {account}». */
  paymentName: string | null;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money, hidden } = useHiddenMoney();
  const { account, balance, charge } = row;

  let subtitle: string;
  if (charge !== null) {
    const date = formatDayMonth(charge.date, locale);
    subtitle =
      paymentName === null
        ? t('accounts.chargedOnDay', { date })
        : t('accounts.chargedOn', { date, account: paymentName });
  } else if (row.goalCount > 0) {
    subtitle = t('accounts.goalsFree', {
      count: row.goalCount,
      amount: money(row.free, currency, locale),
    });
  } else {
    subtitle = t(`accountTypes.${account.type}`);
  }
  const owes = account.type === 'credit_card' && balance < 0;
  const subAmount = owes
    ? t('accounts.toRepay')
    : t('accounts.periodDelta', {
        // In whole units, as the mockup («+340 € nel mese»).
        amount: hidden
          ? money(row.periodNet, currency, locale, 'always')
          : formatMoneyWhole(row.periodNet, currency, locale, 'always'),
      });
  const label = `${account.name}, ${subtitle}, ${money(balance, currency, locale)}, ${subAmount}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: ROW_HEIGHT,
        paddingVertical: 8,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <IconBox name={account.icon as IconName} colour={theme.categoryColor(account.colorIndex)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1}>{account.name}</Text>
        <Text size="footnote" color="textMuted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AmountText
          align="end"
          minor={balance}
          currency={currency}
          locale={locale}
          weight="medium"
          color={balance < 0 ? 'accent' : 'text'}
          // A row's amount is one colour (mockup `.arow`; conti G7): the faint cents are for the heroes.
          flat
        />
        <Text size="caption" color="textMuted" numberOfLines={1}>
          {subAmount}
        </Text>
      </View>
      <Icon name="chevR" size={16} color={theme.palette.textFaint} />
    </Pressable>
  );
}
