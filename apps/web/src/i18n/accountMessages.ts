import type { Messages } from '@saldo/i18n';

/**
 * What the account, goal and archive components read (0.3e-1's decision 7): namespaces, not the catalog. Conti
 * (redesign 3.4) reads the figure cards, the rows, the line and the page status too. Its forms (redesign 3.5) read
 * the colour names, and the transaction form of the right card reads `txForm`, `kinds` and `web.form`.
 */
export type AccountMessages = Pick<
  Messages,
  'accounts' | 'accountTypes' | 'goals' | 'common' | 'kinds' | 'colors' | 'txForm'
> & {
  web: Pick<Messages['web'], 'accounts' | 'form' | 'status' | 'shell'>;
  categories: Pick<Messages['categories'], 'noParent' | 'archivedBadge'>;
  home: Pick<Messages['home'], 'income' | 'expenses' | 'allTransactions' | 'calendarMonth'>;
  transactions: Pick<
    Messages['transactions'],
    'empty' | 'newTransaction' | 'tags' | 'created' | 'changesSaved'
  >;
  targets: Pick<Messages['targets'], 'percent' | 'inLine'>;
  /** «Cambia» of the type chip. */
  recurrence: Pick<Messages['recurrence'], 'change'>;
};

export function accountMessages(catalog: Messages): AccountMessages {
  return {
    accounts: catalog.accounts,
    accountTypes: catalog.accountTypes,
    goals: catalog.goals,
    common: catalog.common,
    kinds: catalog.kinds,
    colors: catalog.colors,
    txForm: catalog.txForm,
    web: {
      accounts: catalog.web.accounts,
      form: catalog.web.form,
      status: catalog.web.status,
      shell: catalog.web.shell,
    },
    categories: {
      noParent: catalog.categories.noParent,
      archivedBadge: catalog.categories.archivedBadge,
    },
    home: {
      income: catalog.home.income,
      expenses: catalog.home.expenses,
      allTransactions: catalog.home.allTransactions,
      calendarMonth: catalog.home.calendarMonth,
    },
    transactions: {
      empty: catalog.transactions.empty,
      newTransaction: catalog.transactions.newTransaction,
      tags: catalog.transactions.tags,
      created: catalog.transactions.created,
      changesSaved: catalog.transactions.changesSaved,
    },
    targets: { percent: catalog.targets.percent, inLine: catalog.targets.inLine },
    recurrence: { change: catalog.recurrence.change },
  };
}
