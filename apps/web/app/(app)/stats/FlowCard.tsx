// apps/web/app/(app)/stats/FlowCard.tsx
'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTRPC } from '../../../src/client/trpc';
import { type SankeyCategory, SankeyChart } from '../../../src/ui/charts/SankeyChart';
import { paletteIndex } from '../../../src/ui/IconBox';
import { GhostChart, StatsCard } from './StatsCard';
import styles from './stats.module.css';
import { useStats } from './statsContext';

/** The key of «Altre (n)» in the money flow: no category has it. */
const OTHERS_NODE = 'others';

/**
 * «Dove vanno i soldi» (mockup `sankey`): the income (and the savings that paid the rest), then fixed, variable
 * and left, then the categories. A category node filters the page; with a filter the other nodes dim.
 */
export function FlowCard() {
  const { t, input, category, toggleCategory, short } = useStats();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.stats.flow.queryOptions(input));
  const { flow } = data;
  const title = t('stats.flowTitle');
  if (data.total <= 0) {
    return (
      <StatsCard title={title}>
        <GhostChart>{t('stats.noExpenses')}</GhostChart>
      </StatsCard>
    );
  }

  const categories: SankeyCategory[] = data.categories.map((entry) => ({
    key: entry.category.id,
    label: entry.category.name,
    value: entry.amount,
    colour: `var(--category-${paletteIndex(entry.category.colorIndex)})`,
    fixed: entry.fixed,
    variable: entry.variable,
    selectable: entry.category.filterable,
  }));
  if (data.others !== null) {
    categories.push({
      key: OTHERS_NODE,
      label: t('stats.othersCount', { count: data.others.count }),
      value: data.others.amount,
      colour: 'var(--color-segment-other)',
      fixed: data.others.fixed,
      variable: data.others.variable,
      selectable: false,
      note: data.others.names.join(', '),
    });
  }
  const middle = [
    { key: 'fixed' as const, label: t('stats.fixed'), value: flow.fixed },
    { key: 'variable' as const, label: t('stats.variable'), value: flow.variable },
    { key: 'left' as const, label: t('stats.left'), value: flow.left },
  ].filter((node) => node.value > 0);
  const savings = flow.fromSavings > 0;

  return (
    <StatsCard
      title={title}
      aside={
        <span className={styles.keyFigure}>{t('stats.fixedShare', { pct: data.fixedShare })}</span>
      }
    >
      <div className={styles.cardBody}>
        <SankeyChart
          income={{
            label: savings ? t('stats.incomePlusSavings') : t('stats.income'),
            value: flow.income,
            savings: savings
              ? { label: t('stats.fromSavings'), value: flow.fromSavings }
              : undefined,
          }}
          middle={middle}
          categories={categories}
          format={(minor) => short(minor)}
          selected={category}
          onSelect={toggleCategory}
          height={320}
          strings={{
            title,
            from: t('period.customFrom'),
            to: t('period.customTo'),
            amount: t('txForm.amount'),
            ofTotal: t('stats.ofTotalShort'),
            includes: t('stats.includes'),
          }}
        />
      </div>
    </StatsCard>
  );
}
