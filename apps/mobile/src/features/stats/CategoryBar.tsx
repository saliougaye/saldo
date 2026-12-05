import type { CurrencyCode, MinorUnits } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { appearing, leaving } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import type { StatsCategory } from './useStatsData';

export interface CategoryBarProps {
  category: StatsCategory;
  /** The counted expenses of the category in the period, and how many rows they are. */
  amount: MinorUnits;
  count: number;
  currency: CurrencyCode;
  onClear: () => void;
  onSeeExpenses: () => void;
}

/**
 * The category filter, said once where every chart can see it (docs/redesign.md 3.3, mockup `catBar`):
 * «Grafici filtrati su», the category chip with its remove button, the total and the count, and «Vedi le spese».
 */
export function CategoryBar({
  category,
  amount,
  count,
  currency,
  onClear,
  onSeeExpenses,
}: CategoryBarProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const colour = theme.categoryColor(category.colorIndex);

  return (
    <Animated.View
      testID="stats-category-bar"
      entering={appearing}
      exiting={leaving}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 8,
        rowGap: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: theme.radii.button,
        borderWidth: 1,
        borderColor: theme.palette.borderStrong,
        backgroundColor: theme.palette.surface,
      }}
    >
      <Text size="footnote" color="textMuted">
        {t('stats.filteredOn')}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: 28,
          paddingStart: 6,
          paddingEnd: 4,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.tint(colour, 0.14),
        }}
      >
        <Icon name={category.icon as IconName} size={14} color={colour} />
        <Text size="footnote" numberOfLines={1}>
          {category.name}
        </Text>
        <Pressable
          testID="stats-category-clear"
          accessibilityRole="button"
          accessibilityLabel={t('transactions.removeFilter', { name: category.name })}
          hitSlop={10}
          onPress={onClear}
          style={({ pressed }) => ({
            width: 20,
            height: 20,
            borderRadius: theme.radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? theme.palette.surface : 'transparent',
            transform: [{ scale: pressed ? 0.92 : 1 }],
          })}
        >
          <Icon name="x" size={12} color={theme.palette.textMuted} />
        </Pressable>
      </View>
      <Text size="footnote" color="textMuted" tabular>
        {t('stats.amountItems', { amount: money(amount, currency, locale), count })}
      </Text>
      <Pressable
        testID="stats-see-expenses"
        accessibilityRole="button"
        hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
        onPress={onSeeExpenses}
        style={({ pressed }) => ({
          marginStart: 'auto',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 2,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text size="footnote" weight="medium">
          {t('stats.seeExpenses')}
        </Text>
        <Icon name="chevR" size={14} color={theme.palette.text} />
      </Pressable>
    </Animated.View>
  );
}
