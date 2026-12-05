import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { DonutChart, type DonutItem } from '../../components/charts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { ChartCard } from './ChartCard';
import type { StatsData } from './useStatsData';

export interface WhereCardProps {
  data: StatsData;
  categoryId: string | null;
  onToggleCategory: (id: string) => void;
  onClearCategory: () => void;
}

/**
 * «Dove sono andati» (docs/redesign.md 3.3, mockup `whereCard`, the phone): the donut of the expenses by
 * category, and the full list under it with the gap of each category from its usual. A row sets the filter;
 * «Tutte» clears it.
 */
export function WhereCard({ data, categoryId, onToggleCategory, onClearCategory }: WhereCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { format: money } = useHiddenMoney();
  const { flow, gap, noise } = data;
  if (flow.categories.length === 0) return null;

  const gapOf = new Map(gap.rows.map((row) => [row.categoryId, row]));
  const items: DonutItem[] = flow.categories.map((entry) => {
    const category = data.categories.get(entry.categoryId);
    const row = gapOf.get(entry.categoryId);
    const note =
      !gap.hasHistory || row === undefined
        ? undefined
        : row.usual === null
          ? { text: t('stats.newLabel'), tone: 'muted' as const }
          : Math.abs(row.gap) < noise
            ? { text: t('stats.asUsual'), tone: 'muted' as const }
            : {
                text: money(row.gap, data.currency, locale, 'always'),
                tone: row.gap > 0 ? ('accent' as const) : ('positive' as const),
              };
    return {
      key: entry.categoryId,
      label: category?.name ?? t('kinds.expense'),
      value: entry.amount,
      colour:
        category === undefined
          ? theme.palette.segmentOther
          : theme.categoryColor(category.colorIndex),
      note: note?.text,
      noteTone: note?.tone,
      selectable: category !== undefined,
    };
  });
  const chosen = categoryId === null ? undefined : data.categories.get(categoryId);
  const chosenAmount =
    categoryId === null
      ? undefined
      : (flow.categories.find((entry) => entry.categoryId === categoryId)?.amount ?? 0);

  return (
    <ChartCard
      title={t('stats.whereTitle')}
      aside={
        <>
          <Text size="footnote" color="textMuted">
            {t('stats.tapToFilter')}
          </Text>
          {chosen === undefined ? null : (
            <Pressable
              testID="stats-where-all"
              accessibilityRole="button"
              hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
              onPress={onClearCategory}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Text size="footnote" weight="medium">
                {t('stats.allShort')}
              </Text>
            </Pressable>
          )}
        </>
      }
    >
      <DonutChart
        items={items}
        total={flow.spent}
        currency={data.currency}
        selected={categoryId}
        onSelect={onToggleCategory}
        strings={{
          title: t('stats.whereTitle'),
          centre: chosen?.name ?? t('stats.expenses'),
        }}
        centreValue={chosenAmount}
        rowTestID={(key) => `stats-where-${key}`}
      />
    </ChartCard>
  );
}
