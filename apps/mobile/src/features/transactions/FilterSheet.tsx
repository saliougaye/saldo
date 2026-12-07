import {
  type Account,
  type Category,
  type CurrencyCode,
  EMPTY_FILTERS,
  hasActiveFilters,
  type Tag,
  type TransactionFacets,
  type TransactionFilters,
} from '@saldo/core';
import { formatMoney } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { PrimaryButton } from '../../components/Button';
import { IconBox } from '../../components/ListRow';
import { Sheet } from '../../components/Sheet';
import { Toggle } from '../../components/Toggle';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { kindLabel } from './FilterTokens';

/** The categories that show before «Mostra tutte»; one more than this shows them all (mockup `LIM`). */
const CATEGORIES_SHOWN = 5;

const KINDS: readonly TransactionFilters['direction'][] = ['all', 'expense', 'income', 'transfer'];

export interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  filters: TransactionFilters;
  onChange: (filters: TransactionFilters) => void;
  /** `transactionFacets` on the rows of the period, with `filters`. */
  facets: TransactionFacets;
  /** How many rows the filters keep: «Mostra N voci». */
  count: number;
  currency: CurrencyCode;
  /** The names of the facets, as the screen reads them. */
  accounts: readonly Account[];
  categories: readonly Category[];
  tags: readonly Tag[];
}

/**
 * «Filtri» (docs/redesign.md 3.2, mockup `facetSheet` of `Confirmed`): the facets of the web in a sheet. Each
 * group counts the rows that the other filters keep (`transactionFacets`), so the user reads the result before
 * the tap. A change applies at once and the list behind follows; the button only closes the sheet.
 */
export function FilterSheet({
  visible,
  onClose,
  filters,
  onChange,
  facets,
  count,
  currency,
  accounts,
  categories,
  tags,
}: FilterSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const [allCategories, setAllCategories] = useState(false);
  const set = (patch: Partial<TransactionFilters>) => onChange({ ...filters, ...patch });

  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const tagById = new Map(tags.map((tag) => [tag.id, tag]));

  // The chosen category always shows, also when the other filters leave it no row.
  const categoryFacets =
    filters.categoryId === null ||
    facets.categories.some((entry) => entry.categoryId === filters.categoryId)
      ? facets.categories
      : [...facets.categories, { categoryId: filters.categoryId, count: 0, amount: 0 }];
  const largest = Math.max(1, ...categoryFacets.map((entry) => entry.amount));
  const folds = categoryFacets.length > CATEGORIES_SHOWN + 1;
  const shownCategories =
    !folds || allCategories
      ? categoryFacets
      : categoryFacets.filter(
          (entry, index) => index < CATEGORIES_SHOWN || entry.categoryId === filters.categoryId,
        );

  // An archived account with no row in the period is only noise; the chosen one stays.
  const accountFacets = facets.accounts.filter((entry) => {
    const account = accountById.get(entry.accountId);
    if (account === undefined) return false;
    return account.archivedAt === null || entry.count > 0 || entry.accountId === filters.accountId;
  });

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('transactions.filters')}
      // «Azzera» is a text link at the end of the head (mockup `.fsheet-h`); the foot keeps one button.
      titleAccessory={
        <Pressable
          testID="filter-reset"
          accessibilityRole="button"
          accessibilityState={{ disabled: !hasActiveFilters(filters) }}
          disabled={!hasActiveFilters(filters)}
          onPress={() => onChange(EMPTY_FILTERS)}
          hitSlop={10}
          style={{ marginLeft: 'auto', opacity: hasActiveFilters(filters) ? 1 : 0.4 }}
        >
          <Text size="control" color="textMuted">
            {t('common.reset')}
          </Text>
        </Pressable>
      }
      tall
    >
      <ScrollView
        testID="filter-sheet"
        style={{ flexShrink: 1, marginHorizontal: -8 }}
        contentContainerStyle={{ gap: 16, paddingBottom: 8 }}
        showsVerticalScrollIndicator={false}
      >
        <Group title={t('quickAdd.kind')}>
          {KINDS.map((kind) => (
            <FacetRow
              key={kind}
              testID={`filter-kind-${kind}`}
              role="radio"
              on={filters.direction === kind}
              label={kindLabel(t, kind)}
              meta={String(facets.kinds[kind])}
              leading={<RadioDot on={filters.direction === kind} />}
              onPress={() => set({ direction: kind })}
            />
          ))}
        </Group>

        <Group title={t('categories.title')}>
          {shownCategories.length === 0 ? (
            <Text size="footnote" color="textMuted" style={{ paddingHorizontal: 8 }}>
              {t('transactions.facetNoCategories')}
            </Text>
          ) : (
            shownCategories.map((entry) => {
              const category = categoryById.get(entry.categoryId);
              const colour = theme.categoryColor(category?.colorIndex ?? 0);
              const on = filters.categoryId === entry.categoryId;
              const name = category?.name ?? '';
              return (
                <FacetRow
                  key={entry.categoryId}
                  testID={`filter-category-${entry.categoryId}`}
                  role="radio"
                  on={on}
                  label={name}
                  meta={formatMoney(entry.amount, currency, locale)}
                  leading={
                    <IconBox name={(category?.icon ?? 'tag') as IconName} colour={colour} small />
                  }
                  onPress={() => set({ categoryId: on ? null : entry.categoryId })}
                  bar={{ colour, fraction: Math.max(0, entry.amount) / largest }}
                />
              );
            })
          )}
          {folds ? (
            <Pressable
              testID="filter-show-all"
              accessibilityRole="button"
              accessibilityState={{ expanded: allCategories }}
              hitSlop={{ top: 7, bottom: 7 }}
              onPress={() => setAllCategories(!allCategories)}
              style={({ pressed }) => ({
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                height: 30,
                paddingHorizontal: 8,
                borderRadius: theme.radii.iconBox,
                backgroundColor: pressed ? theme.palette.raised : 'transparent',
              })}
            >
              <Text size="figureNote" color="textMuted">
                {allCategories
                  ? t('transactions.showLess')
                  : t('transactions.showAll', { count: categoryFacets.length })}
              </Text>
              <View style={{ transform: [{ rotate: allCategories ? '180deg' : '0deg' }] }}>
                <Icon name="chevD" size={13} color={theme.palette.textMuted} />
              </View>
            </Pressable>
          ) : null}
        </Group>

        <Group title={t('accounts.title')}>
          {accountFacets.map((entry) => {
            const account = accountById.get(entry.accountId);
            const on = filters.accountId === entry.accountId;
            return (
              <FacetRow
                key={entry.accountId}
                testID={`filter-account-${entry.accountId}`}
                role="radio"
                on={on}
                disabled={entry.count === 0 && !on}
                label={account?.name ?? ''}
                meta={String(entry.count)}
                leading={
                  <Icon
                    name={(account?.icon ?? 'wallet') as IconName}
                    size={15}
                    color={theme.palette.textMuted}
                  />
                }
                onPress={() => set({ accountId: on ? null : entry.accountId })}
              />
            );
          })}
        </Group>

        {tags.length === 0 ? null : (
          <Group title={t('transactions.tags')}>
            {facets.tags.map((entry) => {
              const on = filters.tagIds.includes(entry.tagId);
              return (
                <FacetRow
                  key={entry.tagId}
                  testID={`filter-tag-${entry.tagId}`}
                  role="checkbox"
                  on={on}
                  disabled={entry.count === 0 && !on}
                  label={`#${tagById.get(entry.tagId)?.name ?? ''}`}
                  meta={String(entry.count)}
                  leading={<CheckBox on={on} />}
                  onPress={() =>
                    set({
                      tagIds: on
                        ? filters.tagIds.filter((id) => id !== entry.tagId)
                        : [...filters.tagIds, entry.tagId],
                    })
                  }
                />
              );
            })}
          </Group>
        )}

        <View
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 8 }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text size="choice" weight="medium">
              {t('transactions.onlyExcluded')}
            </Text>
            <Text size="choiceNote" color="textMuted">
              {t('transactions.excludedCount', { count: facets.excluded })}
            </Text>
          </View>
          <Toggle
            testID="filter-excluded"
            value={filters.onlyExcluded}
            onChange={(onlyExcluded) => set({ onlyExcluded })}
            accessibilityLabel={t('transactions.onlyExcluded')}
            disabled={facets.excluded === 0 && !filters.onlyExcluded}
          />
        </View>
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingTop: 10,
          marginHorizontal: -theme.layout.cardPadding,
          paddingHorizontal: theme.layout.cardPadding,
          borderTopWidth: 1,
          borderTopColor: theme.palette.border,
        }}
      >
        <View style={{ flex: 1 }}>
          <PrimaryButton
            testID="filter-apply"
            label={t('transactions.showItems', { count })}
            onPress={onClose}
          />
        </View>
      </View>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Text
        size="choiceNote"
        weight="medium"
        color="textMuted"
        accessibilityRole="header"
        style={{ paddingHorizontal: 8, marginBottom: 4 }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One option of a facet (mockup `.fopt`): what it is, its name, its count or amount, and a bar for a category. */
function FacetRow({
  testID,
  role,
  on,
  disabled = false,
  label,
  meta,
  leading,
  bar,
  onPress,
}: {
  testID: string;
  role: 'radio' | 'checkbox';
  on: boolean;
  disabled?: boolean;
  label: string;
  meta: string;
  leading: ReactNode;
  bar?: { colour: string; fraction: number };
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={role}
      accessibilityState={{ checked: on, disabled }}
      accessibilityLabel={`${label}, ${meta}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: theme.layout.minHitTarget,
        justifyContent: 'center',
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: theme.radii.iconBox,
        backgroundColor: on || pressed ? theme.palette.raised : 'transparent',
        opacity: disabled ? 0.4 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {leading}
        <Text size="body" weight={on ? 'medium' : 'regular'} numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </Text>
        <Text size="choiceNote" color="textMuted" tabular>
          {meta}
        </Text>
      </View>
      {bar === undefined ? null : (
        <View
          style={{
            height: theme.layout.progressHeight - 1,
            marginTop: 4,
            marginStart: theme.layout.iconBoxSmall + 10,
            borderRadius: theme.radii.chartMark,
            backgroundColor: theme.palette.track,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${Math.round(bar.fraction * 100)}%`,
              height: '100%',
              backgroundColor: bar.colour,
            }}
          />
        </View>
      )}
    </Pressable>
  );
}

function RadioDot({ on }: { on: boolean }) {
  const theme = useTheme();
  const size = theme.layout.choiceDot;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: on ? 4.5 : 1.5,
        borderColor: on ? theme.palette.text : theme.palette.borderStrong,
      }}
    />
  );
}

function CheckBox({ on }: { on: boolean }) {
  const theme = useTheme();
  const size = theme.layout.choiceDot;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: theme.radii.chartMark * 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: on ? 0 : 1.5,
        borderColor: theme.palette.borderStrong,
        backgroundColor: on ? theme.palette.text : 'transparent',
      }}
    >
      {on ? <Icon name="check" size={11} color={theme.palette.bg} strokeWidth={2.5} /> : null}
    </View>
  );
}
