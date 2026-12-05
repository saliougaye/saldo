import { foldFlowCategories } from '@saldo/core';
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

  const folded = foldFlowCategories(flow.categories, TOP_CATEGORIES);
  const kept: SankeyCategory[] = folded.kept.map((entry) => {
    // A parent the user deleted still counts, but does not filter.
    const category = data.look(entry.categoryId);
    return {
      key: entry.categoryId,
      label: category?.name ?? t('common.missing'),
      value: entry.amount,
      colour:
        category === undefined
          ? theme.palette.segmentOther
          : theme.categoryColor(category.colorIndex),
      split: { fixed: entry.fixed, variable: entry.variable },
      selectable: category !== undefined,
    };
  });
  const { others } = folded;
  const categories: SankeyCategory[] =
    others === null
      ? kept
      : [
          ...kept,
          {
            key: OTHERS,
            label: t('stats.othersCount', { count: others.count }),
            value: others.amount,
            colour: theme.palette.segmentOther,
            split: { fixed: others.fixed, variable: others.variable },
            selectable: false,
          },
        ];

  return (
    <ChartCard
      title={t('stats.flowTitle')}
      aside={
        <Text size="footnote" weight="semibold" tabular>
          {t('stats.fixedShare', { pct: hidden ? MASK : data.fixed.share })}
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
