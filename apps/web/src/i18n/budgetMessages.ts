import type { Messages } from '@saldo/i18n';

/** What the budgets page and its form read (0.3e-1's decision 7): namespaces, not the catalog. */
export type BudgetMessages = Pick<Messages, 'budgets' | 'common'> & {
  web: Pick<Messages['web'], 'budgets' | 'form' | 'status'>;
  categories: Pick<Messages['categories'], 'colour' | 'icon' | 'archivedBadge'>;
  /** «Categoria» of the form, the pace of the live box, the row percentages. */
  txForm: Pick<Messages['txForm'], 'category'>;
  /** The rows (`budgetText`) and the live box. */
  targets: Pick<
    Messages['targets'],
    | 'inLine'
    | 'percent'
    | 'itemLabel'
    | 'left'
    | 'overLimitBy'
    | 'overLimitMeta'
    | 'overPaceBy'
    | 'closedMeta'
    | 'spentOf'
    | 'overPaceMeta'
  >;
  /** «{n} transazioni nel periodo» of a suggestion; «Modifiche salvate». */
  transactions: Pick<
    Messages['transactions'],
    'periodCount_one' | 'periodCount_other' | 'changesSaved'
  >;
};

export function budgetMessages(catalog: Messages): BudgetMessages {
  return {
    budgets: catalog.budgets,
    common: catalog.common,
    web: { budgets: catalog.web.budgets, form: catalog.web.form, status: catalog.web.status },
    categories: {
      colour: catalog.categories.colour,
      icon: catalog.categories.icon,
      archivedBadge: catalog.categories.archivedBadge,
    },
    txForm: { category: catalog.txForm.category },
    targets: {
      inLine: catalog.targets.inLine,
      percent: catalog.targets.percent,
      itemLabel: catalog.targets.itemLabel,
      left: catalog.targets.left,
      overLimitBy: catalog.targets.overLimitBy,
      overLimitMeta: catalog.targets.overLimitMeta,
      overPaceBy: catalog.targets.overPaceBy,
      closedMeta: catalog.targets.closedMeta,
      spentOf: catalog.targets.spentOf,
      overPaceMeta: catalog.targets.overPaceMeta,
    },
    transactions: {
      periodCount_one: catalog.transactions.periodCount_one,
      periodCount_other: catalog.transactions.periodCount_other,
      changesSaved: catalog.transactions.changesSaved,
    },
  };
}
