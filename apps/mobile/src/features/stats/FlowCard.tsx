import { foldOthers } from '@saldo/ui';
import { useTranslation } from 'react-i18next';
import { type SankeyCategory, SankeyChart } from '../../components/charts';
import { useAppLocale } from '../../i18n/useAppLocale';
import { Text } from '../../theme/Text';
import { useTheme } from '../../theme/ThemeProvider';
import { useHiddenMoney } from '../hidden/hiddenAmounts';
import { MASK } from '../hidden/mask';
import { ChartCard } from './ChartCard';
import type { StatsData } from './useStatsData';

/** The phone names five categories, then «Altre (n)» (mockup `sankey`, `K`). */
const TOP_CATEGORIES = 5;
/** The height of the plot on the phone (mockup `flowAndWhere`, round 11). */
const FLOW_HEIGHT = 260;
const OTHERS = 'others';

export interface FlowCardProps {
  data: StatsData;
  categoryId: string | null;
  onToggleCategory: (id: string) => void;
}

/**
 * «Dove vanno i soldi» (docs/redesign.md 3.3, mockup `sankey`, the phone): the income, then «Fisse»,
 * «Variabili» and «Restano», then the five largest categories and «Altre (n)». A category takes its money from
 * both middle nodes. A tap on a category sets the filter; the others dim.
 */
export function FlowCard({ data, categoryId, onToggleCategory }: FlowCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const locale = useAppLocale();
  const { hidden, format: money } = useHiddenMoney();
  const { flow } = data;
  if (flow.income === 0 && flow.spent === 0) return null;

  const folded = foldOthers(
    flow.categories.map((entry) => ({ ...entry, key: entry.categoryId, value: entry.amount })),
    TOP_CATEGORIES,
  );
  const kept: SankeyCategory[] = [...folded.kept]
    .sort((a, b) => b.fixed - a.fixed || b.amount - a.amount)
    .map((entry) => {
      const category = data.categories.get(entry.categoryId);
      return {
        key: entry.categoryId,
        label: category?.name ?? t('kinds.expense'),
        value: entry.amount,
        colour:
          category === undefined
            ? theme.palette.segmentOther
            : theme.categoryColor(category.colorIndex),
        split: { fixed: entry.fixed, variable: entry.variable },
        selectable: category !== undefined,
      };
    });
  const rest = folded.other;
  const restKeys = new Set(rest?.keys ?? []);
  const restEntries = flow.categories.filter((entry) => restKeys.has(entry.categoryId));
  // The two parts of «Altre», folded the same way as its total.
  const restFixed =
    foldOthers(
      restEntries.map((entry) => ({ key: entry.categoryId, value: entry.fixed })),
      0,
    ).other?.value ?? 0;
  const categories: SankeyCategory[] =
    rest === null
      ? kept
      : [
          ...kept,
          {
            key: OTHERS,
            label: t('stats.othersCount', { count: rest.count }),
            value: rest.value,
            colour: theme.palette.segmentOther,
            split: { fixed: restFixed, variable: rest.value - restFixed },
            selectable: false,
          },
        ];
  const fixedShare = flow.spent === 0 ? 0 : Math.round((flow.fixed / flow.spent) * 100);

  return (
    <ChartCard
      title={t('stats.flowTitle')}
      aside={
        <Text size="footnote" weight="semibold" tabular>
          {t('stats.fixedShare', { pct: hidden ? MASK : fixedShare })}
        </Text>
      }
    >
      <SankeyChart
        income={{
          label: flow.fromSavings > 0 ? t('stats.incomePlusSavings') : t('stats.income'),
          value: flow.income + flow.fromSavings,
        }}
        middle={[
          { key: 'fixed', label: t('stats.fixed'), value: flow.fixed },
          { key: 'variable', label: t('stats.variable'), value: flow.variable },
          { key: 'left', label: t('stats.left'), value: flow.left },
        ]}
        categories={categories}
        currency={data.currency}
        strings={{
          title: t('stats.flowTitle'),
          share:
            flow.fromSavings > 0
              ? `${t('stats.fromSavings')} ${money(flow.fromSavings, data.currency, locale)}`
              : '',
        }}
        selected={categoryId}
        onSelectCategory={(key) => {
          if (key !== OTHERS) onToggleCategory(key);
        }}
        height={FLOW_HEIGHT}
        nodeTestID={(key) => `stats-flow-${key}`}
      />
    </ChartCard>
  );
}
