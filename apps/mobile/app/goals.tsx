import type { IconName } from '@saldo/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Card } from '../src/components/Card';
import { EmptyState } from '../src/components/EmptyState';
import { IconBox, ListRow } from '../src/components/ListRow';
import { Screen } from '../src/components/Screen';
import { BackButton } from '../src/components/ScreenHeader';
import { SectionLabel } from '../src/components/SectionLabel';
import { GroupHead } from '../src/features/accounts/GroupHead';
import { useAccountWrites } from '../src/features/accounts/useAccountWrites';
import { GoalRow } from '../src/features/goals/GoalRow';
import { useGoalViews } from '../src/features/goals/useGoalViews';
import { HeadLink } from '../src/features/profile/HeadLink';
import { Text } from '../src/theme/Text';
import { useTheme } from '../src/theme/ThemeProvider';

/** §6.35, redesign v2 (mockup `obiettivi`): one card with a row for each open goal, then the closed ones. */
export default function GoalsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { back } = useLocalSearchParams<{ back?: string }>();
  const { views, accounts, loaded } = useGoalViews();
  const writes = useAccountWrites();
  const { t } = useTranslation();
  const closed = accounts.filter(
    (account) => account.type === 'pocket' && account.archivedAt !== null,
  );
  const create = () => router.push('/goal/new');

  return (
    <Screen refreshable>
      {/* «‹ Profilo» from the menu (mockup); the plain disc from Home, which opens it too. */}
      <BackButton label={back === 'profile' ? t('profile.title') : undefined} />
      <Text size="display" weight="semibold" tracking="tighter">
        {t('goals.title')}
      </Text>

      {!loaded ? null : views.length === 0 ? (
        <EmptyState
          kind="yet"
          ghost="bar"
          title={t('goals.empty')}
          body={t('goals.emptyBody')}
          action={{ label: t('goals.newGoal'), onPress: create }}
        />
      ) : (
        // One list card (redesign v2, mockup `obiettivi`): the goals live in Conti, and the head leads there.
        <Card>
          <GroupHead
            title={t('goals.title')}
            trailing={
              <HeadLink
                label={t('goals.openInAccounts')}
                trail="chevR"
                onPress={() => router.navigate('/(tabs)/accounts')}
                testID="goals-open-accounts"
              />
            }
          />
          <View style={{ marginTop: 6 }}>
            {views.map((view) => (
              <GoalRow
                key={view.account.id}
                view={view}
                onPress={() =>
                  router.push({ pathname: '/goal/[id]', params: { id: view.account.id } })
                }
              />
            ))}
          </View>
          <Text size="footnote" color="textFaint" style={{ marginTop: 8 }}>
            {t('goals.alsoInAccounts')}
          </Text>
        </Card>
      )}

      {closed.length === 0 ? null : (
        <>
          <SectionLabel>{t('goals.closedSection')}</SectionLabel>
          <Card padded={false}>
            <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 }}>
              {closed.map((account) => (
                <ListRow
                  key={account.id}
                  title={account.name}
                  leading={
                    <IconBox name={account.icon as IconName} colour={theme.palette.textFaint} />
                  }
                  trailing={
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={10}
                      onPress={() => writes.restoreGoal(account)}
                    >
                      <Text color="accent" weight="medium">
                        {t('common.restore')}
                      </Text>
                    </Pressable>
                  }
                />
              ))}
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
