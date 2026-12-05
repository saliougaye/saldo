import {
  type LocalDate,
  type MinorUnits,
  NEUTRAL_COLOR_INDEX,
  type Transaction,
  UNCATEGORIZED,
} from '@saldo/core';
import { formatMoney } from '@saldo/i18n';
import type { IconName } from '@saldo/ui';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AmountText } from '../../components/AmountText';
import { IconBox } from '../../components/ListRow';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Icon } from '../../theme/Icon';
import { appearing, leaving } from '../../theme/motion';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { useDayNames } from '../transactions/DaySection';
import type { StatsData } from './useStatsData';

export interface ExpenseListProps {
  kind: 'day' | 'category';
  /** The day name with a capital letter, or the category name. */
  title: string;
  /** The head: the category icon, or the calendar for a day. */
  icon: IconName;
  colour: string;
  /** From `@saldo/core`: the day total or the category total of the period. */
  total: MinorUnits;
  /** `expenseList` of core: the largest first. */
  rows: readonly Transaction[];
  /** «2,3 volte la media del periodo» or «+40 € sul solito · il solito 120 €». */
  note: ReactNode | null;
  data: Pick<StatsData, 'look' | 'accounts' | 'currency'>;
  today: LocalDate;
  onClose: () => void;
}

/**
 * The expenses behind a chart (docs/redesign.md 3.3, mockup `drillBody`): the head, the note, and the rows,
 * the largest first. A day list opens inside «Giorno per giorno»; a category list opens as a card under the
 * category bar. A row opens the transaction.
 */
export function ExpenseList({
  kind,
  title,
  icon,
  colour,
  total,
  rows,
  note,
  data,
  today,
  onClose,
}: ExpenseListProps) {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const { dayName } = useDayNames(today);
  const { currency } = data;

  return (
    <Animated.View testID="stats-list" entering={appearing} exiting={leaving}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconBox name={icon} colour={colour} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text weight="semibold" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          <Text size="figureNote" color="textMuted" tabular>
            {t('stats.amountItems', { amount: money(total, currency, locale), count: rows.length })}
          </Text>
        </View>
        <Pressable
          testID="stats-list-close"
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={({ pressed }) => ({
            width: theme.layout.minHitTarget,
            height: theme.layout.minHitTarget,
            marginEnd: -10,
            borderRadius: theme.radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.92 : 1 }],
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="x" size={16} color={theme.palette.textMuted} />
        </Pressable>
      </View>
      {note === null ? null : (
        <Text size="figureNote" color="textMuted" style={{ marginTop: 4 }}>
          {note}
        </Text>
      )}
      <View style={{ marginTop: 6 }}>
        {rows.length === 0 ? (
          <Text size="footnote" color="textMuted" style={{ paddingVertical: 12 }}>
            {t('stats.noExpenses')}
          </Text>
        ) : (
          rows.map((tx) => {
            const category = data.look(tx.categoryId ?? UNCATEGORIZED);
            const categoryName = category?.name ?? t('kinds.expense');
            const account = data.accounts.get(tx.accountId)?.name ?? '';
            const name = tx.description.length > 0 ? tx.description : categoryName;
            const subtitle = [kind === 'day' ? categoryName : dayName(tx.date), account]
              .filter((part) => part.length > 0)
              .join(' · ');
            return (
              <Pressable
                key={tx.id}
                testID={`stats-list-row-${tx.id}`}
                accessibilityRole="button"
                // A single row stays readable in hidden mode (`AmountText` `plain`), so its label does too.
                accessibilityLabel={`${name}, ${subtitle}, ${formatMoney(tx.amount, currency, locale)}`}
                onPress={() =>
                  router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                }
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: theme.layout.minHitTarget + 2,
                  borderRadius: theme.radii.iconBox,
                  backgroundColor: pressed ? theme.palette.raised : 'transparent',
                })}
              >
                <IconBox
                  small
                  name={(category?.icon ?? 'tag') as IconName}
                  colour={theme.categoryColor(category?.colorIndex ?? NEUTRAL_COLOR_INDEX)}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text
                      size="footnote"
                      weight="medium"
                      numberOfLines={1}
                      style={{ flexShrink: 1 }}
                    >
                      {name}
                    </Text>
                    {tx.recurrenceId === null ? null : (
                      <Icon name="repeat" size={12} color={theme.palette.textFaint} />
                    )}
                  </View>
                  <Text size="figureNote" color="textMuted" numberOfLines={1}>
                    {subtitle}
                  </Text>
                </View>
                <AmountText
                  plain
                  align="end"
                  minor={tx.amount}
                  currency={currency}
                  locale={locale}
                  size="footnote"
                  weight="medium"
                />
              </Pressable>
            );
          })
        )}
      </View>
    </Animated.View>
  );
}
