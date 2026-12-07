import {
  type BudgetSuggestion,
  type BudgetView,
  type Category,
  type CurrencyCode,
  NEUTRAL_COLOR_INDEX,
} from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { SmallButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconBox } from '../../components/ListRow';
import { ProgressBar } from '../../components/ProgressBar';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';

/** Mockup `.bchip`: wide enough for «Alimentari» and «1.240 €», narrow enough to show that the row scrolls. */
const CHIP_WIDTH = 150;

/**
 * The budgets of the period as a row of chips (docs/redesign.md 3.1, mockup `.bchips`), in the user's order.
 * Without a budget: «Nessun budget» and the categories the user spends most on (mockup `budEmpty`).
 */
export function BudgetChips({
  views,
  suggestions,
  categories,
  currency,
}: {
  views: readonly BudgetView[];
  suggestions: readonly BudgetSuggestion[];
  categories: readonly Category[];
  currency: CurrencyCode;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const categoryById = new Map(categories.map((category) => [category.id, category]));

  if (views.length === 0) {
    const newBudget = (categoryId?: string) =>
      router.push(
        categoryId === undefined
          ? '/budget/new'
          : { pathname: '/budget/new', params: { category: categoryId } },
      );
    return (
      <Card style={{ gap: 8 }}>
        <Text size="choice" weight="semibold">
          {t('home.noBudgetTitle')}
        </Text>
        <Text size="footnote" color="textMuted" style={{ lineHeight: 19 }}>
          {t('home.noBudgetBody')}
        </Text>
        {suggestions.length === 0 ? (
          <View style={{ flexDirection: 'row', marginTop: 4 }}>
            <SmallButton
              testID="home-set-budget"
              label={t('home.setABudget')}
              icon="plus"
              onPress={() => newBudget()}
            />
          </View>
        ) : (
          suggestions.map((suggestion) => {
            const category = categoryById.get(suggestion.categoryId);
            if (category === undefined) return null;
            return (
              <View
                key={suggestion.categoryId}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  height: 44,
                  paddingStart: 10,
                  paddingEnd: 6,
                  borderRadius: theme.radii.input,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: theme.palette.borderStrong,
                }}
              >
                <IconBox
                  small
                  name={category.icon as IconName}
                  colour={theme.categoryColor(category.colorIndex)}
                />
                <Text size="choice" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {category.name}
                </Text>
                <Text
                  size="figureNote"
                  color="textMuted"
                  tabular
                  numberOfLines={1}
                  style={{ marginStart: 'auto' }}
                >
                  {t('home.usually', { amount: money(suggestion.amount, currency, locale) })}
                </Text>
                <SmallButton
                  label={t('home.setBudget')}
                  accessibilityLabel={`${t('home.setBudget')} · ${category.name}`}
                  onPress={() => newBudget(category.id)}
                />
              </View>
            );
          })
        )}
      </Card>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Edge to edge: the row scrolls under the screen's side padding, and starts where the cards start.
      style={{ marginHorizontal: -theme.layout.screenPaddingX }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: theme.layout.screenPaddingX }}
    >
      {views.map((view) => {
        const category = categoryById.get(view.budget.categoryIds[0] ?? '');
        const colour = theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX);
        const value = view.overLimit
          ? t('home.budgetOver', { amount: money(view.spent - view.limit, currency, locale) })
          : money(view.limit - view.spent, currency, locale);
        return (
          <Pressable
            key={view.budget.id}
            testID={`home-budget-${view.budget.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${view.budget.name}, ${value}`}
            onPress={() => router.push({ pathname: '/budgets', params: { open: view.budget.id } })}
            style={({ pressed }) => ({
              width: CHIP_WIDTH,
              paddingVertical: 10,
              paddingHorizontal: 12,
              gap: 6,
              borderRadius: theme.radii.button,
              borderWidth: 1,
              borderColor: theme.palette.border,
              backgroundColor: theme.palette.surface,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name={view.budget.icon as IconName} size={13} color={theme.palette.textMuted} />
              <Text size="figureNote" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
                {view.budget.name}
              </Text>
            </View>
            <Text
              size="control"
              weight="medium"
              tabular
              numberOfLines={1}
              color={view.overLimit ? 'accent' : 'text'}
            >
              {value}
            </Text>
            <ProgressBar
              ratio={view.ratio}
              // A budget over its limit, or a closed range, has no pace to keep.
              pace={view.open && !view.overLimit ? view.pace : undefined}
              // The category's colour, as in the mockup; only a chip past its limit turns to the over colour.
              fillColor={colour}
              overPace={view.overLimit}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
