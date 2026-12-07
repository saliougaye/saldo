import type { IconName } from '@saldo/ui';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AnimatedAmount } from '../../src/components/AmountText';
import { Card } from '../../src/components/Card';
import { BalanceLine } from '../../src/components/charts/BalanceLine';
import { DetailSkeleton } from '../../src/components/DetailSkeleton';
import { IconBox } from '../../src/components/ListRow';
import { NotFoundScreen } from '../../src/components/NotFoundScreen';
import { Screen } from '../../src/components/Screen';
import { BackButton } from '../../src/components/ScreenHeader';
import { useDelayed } from '../../src/components/useDelayed';
import { useAccountsQuery, useCategories, useSettings } from '../../src/db/hooks';
import { ArchivedAccountView } from '../../src/features/accounts/ArchivedAccountView';
import { useBackLabel } from '../../src/features/accounts/backTo';
import { CreditBox } from '../../src/features/accounts/CreditBox';
import { DetailHead } from '../../src/features/accounts/DetailHead';
import { FlowCards } from '../../src/features/accounts/FlowCards';
import { GoalsSplit } from '../../src/features/accounts/GoalsSplit';
import { RecentRows } from '../../src/features/accounts/RecentRows';
import { useAccountDetail } from '../../src/features/accounts/useAccountDetail';
import { useAccountWrites } from '../../src/features/accounts/useAccountWrites';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Icon } from '../../src/theme/Icon';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * The detail of an account (§6.10, redesign 3.4, mockup `detailOf`, the phone): the balance, the goals inside it,
 * the account's own «Entrate» and «Uscite», the card box, the 8-month line, «Trasferisci», «Nuova transazione»
 * and the last rows. «Archivia conto» is in the edit sheet (redesign 3.5, D11). An archived account opens its
 * read-only detail. Every figure comes from
 * `accountDetailView` of `@saldo/core`.
 */
export default function AccountScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const backLabel = useBackLabel();
  const locale = useAppLocale();
  const { id } = useLocalSearchParams<{ id: string }>();
  const settings = useSettings();
  const { accounts } = useAccountsQuery();
  const categories = useCategories();
  const { detail, months, recent, settle, archivedOn, loaded } = useAccountDetail(id);
  const writes = useAccountWrites();
  const slow = useDelayed(!loaded);
  const currency = settings?.currency ?? 'EUR';

  if (!loaded) return <DetailSkeleton show={slow} />;
  if (detail === null) {
    // A pocket is a goal (§5.14): its screen is the goal's.
    const pocket = accounts.find((candidate) => candidate.id === id && candidate.type === 'pocket');
    if (pocket !== undefined) {
      return <Redirect href={{ pathname: '/goal/[id]', params: { id: pocket.id } }} />;
    }
    return <NotFoundScreen />;
  }

  const { account } = detail;
  const seeAll = () =>
    router.push({ pathname: '/(tabs)/transactions', params: { accountId: account.id } });
  const backToAccounts = () => router.dismissTo('/(tabs)/accounts');

  if (detail.archived) {
    return (
      <ArchivedAccountView
        detail={detail}
        archivedOn={archivedOn}
        accounts={accounts}
        categories={categories}
        recent={recent}
        currency={currency}
        onRestore={() => {
          if (writes.restoreAccount(account)) backToAccounts();
        }}
        onSeeAll={seeAll}
      />
    );
  }

  const owes = detail.due !== null && detail.due > 0;
  const last = detail.series[detail.series.length - 1] ?? 0;
  const paymentName =
    detail.card?.paymentAccountId == null
      ? null
      : (accounts.find((candidate) => candidate.id === detail.card?.paymentAccountId)?.name ??
        null);
  const newTransaction = (kind: 'transfer' | 'expense') =>
    router.push({ pathname: '/transaction/new', params: { from: account.id, kind } });

  return (
    <Screen refreshable>
      <BackButton label={backLabel} />
      {/* One card for the whole account, the pencil in its head (mockup `conto-principale`). */}
      <Card style={{ gap: theme.layout.cardGap, backgroundColor: theme.palette.card }}>
        <DetailHead
          trailing={
            <Pressable
              testID="account-edit"
              accessibilityRole="button"
              accessibilityLabel={t('accounts.editAccount')}
              onPress={() =>
                router.push({ pathname: '/account/edit/[id]', params: { id: account.id } })
              }
              hitSlop={10}
              style={({ pressed }) => ({ padding: 4, opacity: pressed ? 0.6 : 1 })}
            >
              <Icon name="pencil" size={18} color={theme.palette.textMuted} />
            </Pressable>
          }
          icon={
            <IconBox
              name={account.icon as IconName}
              colour={theme.categoryColor(account.colorIndex)}
            />
          }
          name={account.name}
          subtitle={
            account.institution === null
              ? t(`accountTypes.${account.type}`)
              : `${t(`accountTypes.${account.type}`)} · ${account.institution}`
          }
        />

        <View>
          <Text size="footnote" color="textMuted">
            {owes ? t('accounts.toRepay') : t('accounts.balance')}
          </Text>
          <AnimatedAmount
            // A card's debt reads as a debt, «−791,69 €» in the accent, as on the web (round 2 N1).
            minor={owes ? -Math.abs(detail.due ?? 0) : detail.balance}
            currency={currency}
            locale={locale}
            size="amountLg"
            weight="semibold"
            tracking="tightest"
            color={owes || detail.balance < 0 ? 'accent' : 'text'}
          />
          {detail.goals.length === 0 ? null : (
            <GoalsSplit
              goals={detail.goals}
              inGoals={detail.inGoals}
              free={detail.free}
              currency={currency}
            />
          )}
        </View>

        <FlowCards flows={detail.flows} period={detail.period} currency={currency} />

        {detail.card === null ? null : (
          <CreditBox
            box={detail.card}
            currency={currency}
            paymentName={paymentName}
            closeDay={account.creditCloseDay}
            chargeDay={account.creditChargeDay}
            onSettle={
              settle === null
                ? null
                : () => router.push({ pathname: '/transaction/new', params: settle })
            }
          />
        )}

        <View style={{ gap: 6 }}>
          <Text size="footnote" color="textMuted">
            {t('accounts.monthsDelta')}
          </Text>
          <BalanceLine
            points={detail.series}
            months={months}
            colour={last < 0 ? theme.palette.accent : theme.categoryColor(account.colorIndex)}
            currency={currency}
            width={326}
            height={120}
            label={t('accounts.trendLabel', { count: detail.series.length })}
            testID="account-line"
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <GhostAction
            icon="swap"
            label={t('accounts.transfer')}
            onPress={() => newTransaction('transfer')}
            grow={1}
          />
          <GhostAction
            icon="plus"
            label={t('transactions.newTransaction')}
            onPress={() => newTransaction('expense')}
            grow={1.4}
          />
        </View>

        <RecentRows
          bare
          account={account}
          accounts={accounts}
          categories={categories}
          rows={recent}
          currency={currency}
          onSeeAll={seeAll}
        />
      </Card>
    </Screen>
  );
}

/** «⇄ Trasferisci», «+ Nuova transazione» (mockup `.btn-ghost` with its icon): one line each. */
function GhostAction({
  icon,
  label,
  onPress,
  grow,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  grow: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: grow,
        flexBasis: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: theme.layout.controlHeight,
        paddingHorizontal: 10,
        borderRadius: theme.radii.button,
        borderWidth: 1,
        borderColor: theme.palette.border,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Icon name={icon} size={16} color={theme.palette.text} />
      <Text
        weight="medium"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        style={{ flexShrink: 1 }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
