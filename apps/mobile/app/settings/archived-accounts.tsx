import type { ArchivedAccountItem, ClosedGoalItem } from '@saldo/core';
import { formatLongDate } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { AmountText } from '../../src/components/AmountText';
import { Card } from '../../src/components/Card';
import { IconBox } from '../../src/components/ListRow';
import { Screen } from '../../src/components/Screen';
import { BackButton } from '../../src/components/ScreenHeader';
import { SectionLabel } from '../../src/components/SectionLabel';
import { SkeletonList } from '../../src/components/Skeleton';
import { TargetRing } from '../../src/components/TargetRing';
import { useDelayed } from '../../src/components/useDelayed';
import { useSettings } from '../../src/db/hooks';
import { backTo, useBackLabel } from '../../src/features/accounts/backTo';
import { DetailHead } from '../../src/features/accounts/DetailHead';
import { useArchiveData } from '../../src/features/accounts/useArchiveData';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { MASK } from '../../src/features/hidden/mask';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Icon } from '../../src/theme/Icon';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/** The faded ring of a closed goal (mockup `xRow`, 36). */
const RING = 36;

/**
 * «Archivio» (redesign 3.4, mockup `archPanel`): the archived accounts and the closed goals, the newest first. A row
 * opens its read-only detail, where «Ripristina» is. Conti and Profilo both open this page.
 */
export default function ArchiveScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const backLabel = useBackLabel();
  const locale = useAppLocale();
  const settings = useSettings();
  const { hidden, format: money } = useHiddenMoney();
  const { list, loaded } = useArchiveData();
  const slow = useDelayed(!loaded);
  const currency = settings?.currency ?? 'EUR';

  const row = (key: string, props: RowProps) => <ArchiveItem key={key} {...props} />;
  const accountRow = (item: ArchivedAccountItem) => {
    const subtitle = t('accounts.archivedOn', { date: formatLongDate(item.archivedOn, locale) });
    return row(item.account.id, {
      leading: <IconBox name={item.account.icon as IconName} colour={theme.palette.textFaint} />,
      name: item.account.name,
      subtitle,
      trailing: (
        <AmountText
          align="end"
          minor={item.balance}
          currency={currency}
          locale={locale}
          weight="medium"
          flat
        />
      ),
      label: `${item.account.name}, ${subtitle}, ${money(item.balance, currency, locale)}`,
      onPress: () =>
        router.push({
          pathname: '/account/[id]',
          params: { id: item.account.id, ...backTo('archive') },
        }),
    });
  };
  const goalRow = (item: ClosedGoalItem) => {
    // The row names the larger part (Q11); a goal that held nothing when it closed says so.
    const { lead } = item.summary;
    const how =
      lead === null
        ? t('goals.closedEmpty')
        : lead.kind === 'spent'
          ? t('goals.closedSpent', { amount: money(lead.amount, currency, locale) })
          : t('goals.closedReturned', { amount: money(lead.amount, currency, locale) });
    const subtitle = `${t('goals.closedOn', { date: formatLongDate(item.closedOn, locale) })} · ${how}`;
    const percent = hidden ? MASK : t('targets.percent', { value: Math.round(item.ratio * 100) });
    return row(item.account.id, {
      leading: (
        <TargetRing
          size={RING}
          ratio={item.ratio}
          pace={null}
          tone="plain"
          icon={item.account.icon as IconName}
          colour={theme.palette.textFaint}
        />
      ),
      name: item.account.name,
      subtitle,
      trailing: (
        <Text color="textMuted" tabular>
          {percent}
        </Text>
      ),
      label: `${item.account.name}, ${subtitle}, ${percent}`,
      onPress: () =>
        router.push({
          pathname: '/goal/[id]',
          params: { id: item.account.id, ...backTo('archive') },
        }),
    });
  };

  const body = () => {
    if (!loaded || list === null) {
      return slow ? <SkeletonList rows={3} label={t('common.loading')} /> : null;
    }
    if (list.count === 0) {
      return <Text color="textMuted">{t('accounts.archiveEmpty')}</Text>;
    }
    return (
      <>
        {list.accounts.length === 0 ? null : (
          <View style={{ gap: 4 }}>
            <SectionLabel>{t('accounts.archived')}</SectionLabel>
            <View>{list.accounts.map(accountRow)}</View>
          </View>
        )}
        {list.goals.length === 0 ? null : (
          <View style={{ gap: 4 }}>
            <SectionLabel>{t('goals.closedSection')}</SectionLabel>
            <View>{list.goals.map(goalRow)}</View>
          </View>
        )}
      </>
    );
  };

  return (
    <Screen refreshable>
      <BackButton label={backLabel} />
      {/* One card: the head, the note, then the two groups under their labels (mockup `archPanel`). */}
      <Card style={{ gap: 14, backgroundColor: theme.palette.card }}>
        <DetailHead
          icon={<IconBox name="archive" colour={theme.palette.textMuted} />}
          name={t('accounts.archiveTitle')}
          subtitle={list === null ? undefined : t('accounts.archiveCount', { count: list.count })}
        />
        <Text size="footnote" color="textMuted">
          {`${t('accounts.archivedNote')} ${t('accounts.archivedRestoreNote')}`}
        </Text>
        {body()}
      </Card>
    </Screen>
  );
}

interface RowProps {
  leading: ReactNode;
  name: string;
  subtitle: string;
  trailing: ReactNode;
  /** One element for the screen reader and for Maestro: «name, subtitle, amount». */
  label: string;
  onPress: () => void;
}

/** One row of «Archivio» (mockup `xRow`): faded, with a chevron, opening the read-only detail. */
function ArchiveItem({ leading, name, subtitle, trailing, label, onPress }: RowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 58,
        paddingVertical: 8,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1}>{name}</Text>
        <Text size="footnote" color="textMuted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {trailing}
      <Icon name="chevR" size={16} color={theme.palette.textFaint} />
    </Pressable>
  );
}
