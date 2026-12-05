import type { Category, CategoryListRow } from '@saldo/core';
import { categoryLook } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SmallButton } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { IconBox, ListRow } from '../../src/components/ListRow';
import { SkeletonList } from '../../src/components/Skeleton';
import { useDelayed } from '../../src/components/useDelayed';
import { reorderCategory } from '../../src/db/adminService';
import { db } from '../../src/db/client';
import { useRepositories } from '../../src/db/DatabaseProvider';
import { useCategoriesQuery, useSettings } from '../../src/db/hooks';
import { useCategoryList } from '../../src/features/categories/useCategoryList';
import { useHiddenMoney } from '../../src/features/hidden/hiddenAmounts';
import { SettingScreen } from '../../src/features/profile/SettingScreen';
import { useAppLocale } from '../../src/i18n/useAppLocale';
import { Icon } from '../../src/theme/Icon';
import { entering } from '../../src/theme/motion';
import { Text } from '../../src/theme/Text';
import { useTheme } from '../../src/theme/ThemeProvider';

type Direction = Category['direction'];

/** A sibling group with two rows or more: the only place «Riordina» can move something (F8). */
const canReorder = (rows: readonly CategoryListRow[]) =>
  rows.length > 1 || rows.some((row) => row.children.length > 1);

const countRows = (rows: readonly CategoryListRow[]) =>
  rows.reduce((sum, row) => sum + 1 + row.children.length, 0);

/**
 * Categorie (§6.9, §5.11, redesign 3.6). One card for each direction: each top-level category with
 * its subcategories under it, the count over all dates, and the category's own budget. A tap opens
 * the category sheet (F5). «Riordina» moves a row among its siblings (F8). Delete is not offered:
 * the sheet archives, and a category with transactions moves them first (F9).
 */
export default function CategoriesAdmin() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const repos = useRepositories();
  const locale = useAppLocale();
  const currency = useSettings()?.currency ?? 'EUR';
  const money = useHiddenMoney();
  const { rows: categories } = useCategoriesQuery();
  const { view, loaded } = useCategoryList();
  const slow = useDelayed(!loaded);
  const [reordering, setReordering] = useState<Direction | null>(null);

  const open = (id: string) => router.push({ pathname: '/category/edit/[id]', params: { id } });

  const arrow = (category: Category, step: -1 | 1, disabled: boolean) => (
    <Pressable
      testID={`category-${step === -1 ? 'up' : 'down'}-${category.id}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={t(step === -1 ? 'categories.moveUp' : 'categories.moveDown', {
        name: category.name,
      })}
      disabled={disabled}
      // Two discs with a gap between them: a tap in the gap must not reorder the wrong way.
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      onPress={() => reorderCategory(db, repos, category.id, step)}
      style={({ pressed }) => ({
        width: theme.layout.headerButton,
        height: theme.layout.headerButton,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.pill,
        backgroundColor: theme.palette.raised,
        opacity: disabled ? 0.35 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <View style={step === -1 ? { transform: [{ rotate: '180deg' }] } : undefined}>
        <Icon name="chevD" size={14} color={theme.palette.text} />
      </View>
    </Pressable>
  );

  const arrows = (category: Category, index: number, siblings: number) => (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {arrow(category, -1, index === 0)}
      {arrow(category, 1, index === siblings - 1)}
    </View>
  );

  const subtitle = (row: CategoryListRow) =>
    [
      t('categories.uses', { count: row.uses }),
      row.budget === null
        ? null
        : t('categories.rowBudget', { amount: money.format(row.budget, currency, locale) }),
      row.children.length === 0
        ? null
        : t('categories.subcategoriesCount', { count: row.children.length }),
    ]
      .filter((part) => part !== null)
      .join(' · ');

  const child = (row: CategoryListRow, index: number, siblings: number, moving: boolean) => {
    // D5: a subcategory shows its parent's look.
    const look = categoryLook(row.category, categories);
    return (
      <View key={row.category.id} style={{ paddingStart: theme.layout.iconBox + 12 }}>
        <ListRow
          title={row.category.name}
          subtitle={t('categories.uses', { count: row.uses })}
          leading={
            <IconBox
              name={look.icon as IconName}
              colour={theme.categoryColor(look.colorIndex)}
              small
            />
          }
          onPress={moving ? undefined : () => open(row.category.id)}
          chevron={!moving}
          trailing={moving ? arrows(row.category, index, siblings) : undefined}
          testID={`category-row-${row.category.id}`}
        />
      </View>
    );
  };

  const parent = (row: CategoryListRow, index: number, siblings: number, moving: boolean) => (
    <View key={row.category.id}>
      <ListRow
        title={row.category.name}
        subtitle={subtitle(row)}
        leading={
          <IconBox
            name={row.category.icon as IconName}
            colour={theme.categoryColor(row.category.colorIndex)}
          />
        }
        onPress={moving ? undefined : () => open(row.category.id)}
        chevron={!moving}
        trailing={moving ? arrows(row.category, index, siblings) : undefined}
        testID={`category-row-${row.category.id}`}
      />
      {row.children.map((each, i) => child(each, i, row.children.length, moving))}
    </View>
  );

  const card = (direction: Direction, index: number) => {
    const rows = direction === 'expense' ? view.expense : view.income;
    const moving = reordering === direction;
    return (
      <Animated.View key={direction} entering={entering(index)}>
        <Card padded={false}>
          <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 8 }}>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}
            >
              <Text weight="semibold" style={{ flex: 1 }}>
                {direction === 'expense' ? t('categories.expenses') : t('categories.income')}
                <Text color="textMuted" tabular>{`  ${countRows(rows)}`}</Text>
              </Text>
              {canReorder(rows) ? (
                <SmallButton
                  label={moving ? t('common.done') : t('categories.reorder')}
                  tone={moving ? 'ink' : 'ghost'}
                  onPress={() => setReordering(moving ? null : direction)}
                  testID={`categories-reorder-${direction}`}
                />
              ) : null}
              {moving ? null : (
                <SmallButton
                  label={t('categories.newShort')}
                  icon="plus"
                  onPress={() => router.push({ pathname: '/category/new', params: { direction } })}
                  testID={`categories-new-${direction}`}
                />
              )}
            </View>
            {!loaded ? (
              slow ? (
                <SkeletonList rows={direction === 'expense' ? 5 : 2} label={t('common.loading')} />
              ) : null
            ) : rows.length === 0 ? (
              <Text color="textMuted" style={{ paddingVertical: 8 }}>
                {t('categories.empty')}
              </Text>
            ) : (
              rows.map((row, i) => parent(row, i, rows.length, moving))
            )}
          </View>
        </Card>
      </Animated.View>
    );
  };

  return (
    <SettingScreen title={t('categories.title')} backLabel={t('profile.title')} card={false}>
      {card('expense', 0)}
      {card('income', 1)}

      {view.archivedCount === 0 ? null : (
        // One door, not an accordion with no cue: the same row the Accounts tab uses.
        <Animated.View entering={entering(2)}>
          <Card padded={false}>
            <View style={{ paddingHorizontal: theme.layout.cardPadding, paddingVertical: 4 }}>
              <ListRow
                title={t('categories.archived')}
                leading={<IconBox name="archive" colour={theme.palette.textFaint} small />}
                trailing={<Text color="textMuted">{String(view.archivedCount)}</Text>}
                onPress={() => router.push('/settings/archived-categories')}
                testID="categories-archived"
                chevron
              />
            </View>
          </Card>
        </Animated.View>
      )}
    </SettingScreen>
  );
}
