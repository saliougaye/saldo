// apps/web/app/(app)/home/HomeBudgets.tsx
'use client';

import { NEUTRAL_COLOR_INDEX } from '@saldo/core';
import type { IconName } from '@saldo/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import { useTRPC } from '../../../src/client/trpc';
import type { HomeBudgetItem } from '../../../src/features/home/homeSections';
import { AppLink } from '../../../src/ui/AppLink';
import { Icon } from '../../../src/ui/Icon';
import { paletteIndex } from '../../../src/ui/IconBox';
import styles from './home.module.css';
import { useHome } from './homeContext';

const BUDGETS_HREF = '/profile/budgets';
const NEW_BUDGET_HREF = '/profile/budgets?new';

/** «Imposta»: the budget form with the category and the usual amount filled in, as Budget's own suggestions. */
function suggestionHref(categoryId: string, amount: number): string {
  return `${NEW_BUDGET_HREF}&category=${encodeURIComponent(categoryId)}&amount=${amount}`;
}

/** The category's colour for `.dot` and the chip bar. */
function tint(colorIndex: number | null): CSSProperties {
  return {
    '--tint-colour': `var(--category-${paletteIndex(colorIndex ?? NEUTRAL_COLOR_INDEX)})`,
  } as CSSProperties;
}

function Dot({ icon, colorIndex }: { icon: string; colorIndex: number | null }) {
  return (
    <span className={`${styles.dot} ${styles.dotSmall}`} style={tint(colorIndex)}>
      <Icon name={icon as IconName} size={14} />
    </span>
  );
}

function percent(ratio: number): string {
  return `${Math.min(Math.max(ratio, 0), 1) * 100}%`;
}

/**
 * The budgets of the left card (mockup `.a2-bud`): only the ones at risk, then «Tutti i budget». Below 760 px,
 * every budget as a chip in a row that scrolls (mockup `.bchips`). Without a budget, where the user usually
 * spends most, to start one (mockup `budEmpty`).
 *
 * The rows sit under the calendar and the chips above it, so Home renders each `layout` in its own place and
 * the CSS shows one of the two: the DOM order is the order on screen, and Tab follows it at every width.
 */
export function HomeBudgets({ layout }: { layout: 'rows' | 'chips' }) {
  const { t, input } = useHome();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.home.budgets.queryOptions(input));

  if (data.items.length === 0) return <NoBudget suggestions={data.suggestions} />;

  const byId = new Map(data.items.map((item) => [item.id, item]));
  const atRisk = data.atRiskIds.flatMap((id) => {
    const item = byId.get(id);
    return item === undefined ? [] : [item];
  });

  if (layout === 'chips') {
    return (
      <div className={styles.chips}>
        {data.items.map((item) => (
          <BudgetChip key={item.id} item={item} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.budRows}>
      {atRisk.length === 0 ? (
        <div className={styles.budRow}>
          <span className={`${styles.dot} ${styles.dotSmall}`} style={tint(null)}>
            <Icon name="check" size={14} />
          </span>
          <span>{t('home.budgetsFine')}</span>
        </div>
      ) : (
        atRisk.map((item) => <RiskRow key={item.id} item={item} />)
      )}
      <AppLink className={styles.allBudgets} href={BUDGETS_HREF}>
        {t('targets.allBudgets')}
        <Icon name="chevR" size={14} />
      </AppLink>
    </div>
  );
}

function RiskRow({ item }: { item: HomeBudgetItem }) {
  const { t, money } = useHome();
  return (
    <AppLink className={styles.budRow} href={`${BUDGETS_HREF}?b=${item.id}`}>
      <Dot icon={item.icon} colorIndex={item.colorIndex} />
      <span>{item.name}</span>
      <span className={`${styles.budLeft} ${item.overLimit ? styles.attention : ''}`}>
        {item.overLimit
          ? t('home.budgetOver', { amount: money(-item.left) })
          : t('home.budgetLeftOverPace', { amount: money(item.left) })}
      </span>
    </AppLink>
  );
}

function BudgetChip({ item }: { item: HomeBudgetItem }) {
  const { t, money } = useHome();
  return (
    <AppLink
      className={styles.chip}
      href={`${BUDGETS_HREF}?b=${item.id}`}
      style={tint(item.colorIndex)}
    >
      <span className={styles.chipTop}>
        <Icon name={item.icon as IconName} size={14} />
        {item.name}
      </span>
      <span className={`${styles.chipValue} ${item.overLimit ? styles.attention : ''}`}>
        {item.overLimit ? t('home.budgetOver', { amount: money(-item.left) }) : money(item.left)}
      </span>
      <span className={styles.bar} aria-hidden="true">
        <span
          // The mockup: the fill keeps the category colour; only a budget over its limit turns.
          className={`${styles.barFill} ${item.overLimit ? styles.attention : ''}`}
          style={{ width: percent(item.ratio) }}
        />
        {item.pace === null || item.overLimit ? null : (
          <span className={styles.barTick} style={{ left: percent(item.pace) }} />
        )}
      </span>
    </AppLink>
  );
}

function NoBudget({
  suggestions,
}: {
  suggestions: {
    categoryId: string;
    name: string;
    icon: string;
    colorIndex: number | null;
    amount: number;
  }[];
}) {
  const { t, money } = useHome();
  return (
    <div className={styles.noBudget}>
      <h3>{t('home.noBudgetTitle')}</h3>
      <p className={styles.note}>{t('home.noBudgetBody')}</p>
      {suggestions.length === 0 ? (
        <div>
          <AppLink className={`${styles.button} ${styles.buttonGhost}`} href={NEW_BUDGET_HREF}>
            <Icon name="plus" size={14} />
            {t('home.setABudget')}
          </AppLink>
        </div>
      ) : (
        suggestions.map((suggestion) => (
          <div key={suggestion.categoryId} className={styles.suggestion}>
            <Dot icon={suggestion.icon} colorIndex={suggestion.colorIndex} />
            <span>{suggestion.name}</span>
            <span className={styles.budLeft}>
              {t('home.usually', { amount: money(suggestion.amount) })}
            </span>
            <AppLink
              className={`${styles.button} ${styles.buttonGhost}`}
              href={suggestionHref(suggestion.categoryId, suggestion.amount)}
            >
              {t('home.setBudget')}
            </AppLink>
          </div>
        ))
      )}
    </div>
  );
}
