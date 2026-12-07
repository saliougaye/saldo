import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { IconBox, ListRow } from '../../src/components/ListRow';
import { SkeletonList } from '../../src/components/Skeleton';
import { useDelayed } from '../../src/components/useDelayed';
import { useSettings } from '../../src/db/hooks';
import { GroupHead } from '../../src/features/accounts/GroupHead';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { HeadLink } from '../../src/features/profile/HeadLink';
import { SettingScreen } from '../../src/features/profile/SettingScreen';
import { useTagList } from '../../src/features/tags/useTagList';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * Tag (§6.13, §5.10, redesign 3.6). The names as typed, the most used first, each with its count over all dates
 * (D10) and what it spent. One card holds the rows, «+ Nuovo tag» and the note (redesign v2, mockup `tag`). A tap
 * opens the tag sheet (F5), where the rename, the merge and the delete live.
 */
export default function TagsAdmin() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { rows, loaded } = useTagList();
  const slow = useDelayed(!loaded);
  const create = () => router.push('/tag/new');
  const { format } = useHiddenMoney();
  const locale = useAppLocale();
  const currency = useSettings()?.currency ?? 'EUR';

  return (
    <SettingScreen title={t('tags.title')} backLabel={t('profile.title')} card={false}>
      {!loaded ? (
        slow ? (
          <SkeletonList rows={4} label={t('common.loading')} />
        ) : null
      ) : rows.length === 0 ? (
        <EmptyState
          kind="yet"
          ghost="chips"
          title={t('tags.empty')}
          body={t('tags.emptyBody')}
          action={{ label: t('tags.newTag'), onPress: create }}
        />
      ) : (
        <Card>
          <GroupHead
            title={t('tags.title')}
            trailing={
              <HeadLink label={t('tags.newTag')} lead="plus" onPress={create} testID="tags-new" />
            }
          />
          <View style={{ marginTop: 6 }}>
            {rows.map((row) => (
              <ListRow
                key={row.tag.id}
                title={row.tag.name}
                subtitle={t('tags.uses', { count: row.uses })}
                leading={<IconBox name="tag" colour={theme.palette.textMuted} />}
                trailing={
                  <Text color="textMuted" tabular>
                    {format(row.spent, currency, locale)}
                  </Text>
                }
                onPress={() =>
                  router.push({ pathname: '/tag/edit/[id]', params: { id: row.tag.id } })
                }
                testID={`tag-row-${row.tag.id}`}
                chevron
              />
            ))}
          </View>
          <Text size="footnote" color="textFaint" style={{ marginTop: 8 }}>
            {t('tags.footnote')}
          </Text>
        </Card>
      )}
    </SettingScreen>
  );
}
