import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SmallButton } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { EmptyState } from '../../src/components/EmptyState';
import { ListRow } from '../../src/components/ListRow';
import { SkeletonList } from '../../src/components/Skeleton';
import { useDelayed } from '../../src/components/useDelayed';
import { SettingScreen } from '../../src/features/profile/SettingScreen';
import { useTagList } from '../../src/features/tags/useTagList';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

/**
 * Tag (§6.13, §5.10, redesign 3.6). The names as typed, the most used first, each with its count over all dates
 * (D10). A tap opens the tag sheet (F5), where the rename, the merge and the delete live.
 */
export default function TagsAdmin() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { rows, loaded } = useTagList();
  const slow = useDelayed(!loaded);
  const create = () => router.push('/tag/new');

  return (
    <SettingScreen
      title={t('tags.title')}
      backLabel={t('profile.title')}
      card={false}
      trailing={
        <SmallButton label={t('tags.newTag')} icon="plus" onPress={create} testID="tags-new" />
      }
    >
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
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 }}>
            {rows.map((row) => (
              <ListRow
                key={row.tag.id}
                title={row.tag.name}
                subtitle={t('tags.uses', { count: row.uses })}
                onPress={() =>
                  router.push({ pathname: '/tag/edit/[id]', params: { id: row.tag.id } })
                }
                testID={`tag-row-${row.tag.id}`}
                chevron
              />
            ))}
          </View>
        </Card>
      )}

      <Text size="footnote" color="textMuted">
        {t('tags.footnote')}
      </Text>
    </SettingScreen>
  );
}
