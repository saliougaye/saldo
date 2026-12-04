import {
  type Account,
  type Category,
  EMPTY_FILTERS,
  type Tag,
  type TransactionFilters,
} from '@saldo/core';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../theme/Icon';
import { appearing, leaving, reflowing } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';

/** The label of each kind in the «Tipo» facet and on its token. */
export function kindLabel(t: TFunction, kind: TransactionFilters['direction']): string {
  switch (kind) {
    case 'all':
      return t('transactions.kindAll');
    case 'expense':
      return t('stats.expenses');
    case 'income':
      return t('stats.income');
    case 'transfer':
      return t('transactions.kindTransfers');
  }
}

/** How many filters are on, the search text not counted: the badge on «Filtri». */
export function activeFilterCount(filters: TransactionFilters): number {
  return (
    (filters.direction === 'all' ? 0 : 1) +
    (filters.accountId === null ? 0 : 1) +
    (filters.categoryId === null ? 0 : 1) +
    filters.tagIds.length +
    (filters.onlyExcluded ? 1 : 0)
  );
}

interface Token {
  key: string;
  label: string;
  clear: (filters: TransactionFilters) => TransactionFilters;
}

export interface FilterTokensProps {
  filters: TransactionFilters;
  onChange: (filters: TransactionFilters) => void;
  accounts: readonly Account[];
  categories: readonly Category[];
  tags: readonly Tag[];
}

/**
 * The active filters under the search (docs/redesign.md 3.2, mockup `.tp-chips` of `Confirmed`): one token for
 * each, with its remove button, then «Azzera». The search text is not a token: the field shows it.
 */
export function FilterTokens({ filters, onChange, accounts, categories, tags }: FilterTokensProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const tokens: Token[] = [];
  if (filters.direction !== 'all') {
    tokens.push({
      key: 'kind',
      label: kindLabel(t, filters.direction),
      clear: (f) => ({ ...f, direction: 'all' }),
    });
  }
  if (filters.categoryId !== null) {
    const id = filters.categoryId;
    tokens.push({
      key: 'category',
      label: categories.find((category) => category.id === id)?.name ?? t('transactions.category'),
      clear: (f) => ({ ...f, categoryId: null }),
    });
  }
  if (filters.accountId !== null) {
    const id = filters.accountId;
    tokens.push({
      key: 'account',
      label: accounts.find((account) => account.id === id)?.name ?? t('transactions.account'),
      clear: (f) => ({ ...f, accountId: null }),
    });
  }
  for (const tagId of filters.tagIds) {
    tokens.push({
      key: `tag-${tagId}`,
      label: `#${tags.find((tag) => tag.id === tagId)?.name ?? ''}`,
      clear: (f) => ({ ...f, tagIds: f.tagIds.filter((id) => id !== tagId) }),
    });
  }
  if (filters.onlyExcluded) {
    tokens.push({
      key: 'excluded',
      label: t('transactions.onlyExcluded'),
      clear: (f) => ({ ...f, onlyExcluded: false }),
    });
  }

  if (tokens.length === 0) return null;

  return (
    <Animated.View entering={appearing} exiting={leaving}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Edge to edge under the screen padding, as the chips it replaces; `flexGrow: 0` keeps a horizontal
        // scroll view in a column from stretching and clipping its tokens.
        style={{ flexGrow: 0, flexShrink: 0, marginHorizontal: -theme.layout.screenPaddingX }}
        contentContainerStyle={{
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: theme.layout.screenPaddingX,
          paddingVertical: 2,
        }}
      >
        {tokens.map((token) => (
          <Animated.View
            key={token.key}
            entering={appearing}
            exiting={leaving}
            layout={reflowing}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              height: theme.layout.chipHeight - 2,
              paddingStart: 11,
              paddingEnd: 5,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.palette.raised,
            }}
          >
            <Text size="footnote" numberOfLines={1}>
              {token.label}
            </Text>
            <Pressable
              testID={`transactions-token-${token.key}`}
              accessibilityRole="button"
              accessibilityLabel={t('transactions.removeFilter', { name: token.label })}
              hitSlop={10}
              onPress={() => onChange(token.clear(filters))}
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
          </Animated.View>
        ))}
        <Animated.View layout={reflowing}>
          <Pressable
            testID="transactions-reset"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            // «Azzera» clears every filter, the search text too (mockup `reset`).
            onPress={() => onChange(EMPTY_FILTERS)}
            style={({ pressed }) => ({ paddingHorizontal: 6, opacity: pressed ? 0.6 : 1 })}
          >
            <View>
              <Text size="footnote" color="textMuted" weight="medium">
                {t('common.reset')}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
}
