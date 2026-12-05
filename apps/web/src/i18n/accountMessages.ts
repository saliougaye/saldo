import type { Messages } from '@saldo/i18n';

/**
 * What the account, goal and archive components read (0.3e-1's decision 7): namespaces, not the catalog. Conti
 * (redesign 3.4) reads the figure cards, the rows, the line and the page status too.
 */
export type AccountMessages = Pick<
  Messages,
  'accounts' | 'accountTypes' | 'goals' | 'common' | 'kinds'
> & {
  web: Pick<Messages['web'], 'accounts' | 'form' | 'status' | 'shell'>;
  /** The card's day selects offer «Nessuno» as the phone's `day()` does. */
  categories: Pick<Messages['categories'], 'noParent'>;
  home: Pick<Messages['home'], 'income' | 'expenses' | 'allTransactions' | 'calendarMonth'>;
  transactions: Pick<Messages['transactions'], 'empty' | 'newTransaction'>;
  targets: Pick<Messages['targets'], 'percent'>;
  /** «Saldo» in the tooltip of the 8-month line. */
  txForm: Pick<Messages['txForm'], 'balance'>;
};

export function accountMessages(catalog: Messages): AccountMessages {
  return {
    accounts: catalog.accounts,
    accountTypes: catalog.accountTypes,
    goals: catalog.goals,
    common: catalog.common,
    kinds: catalog.kinds,
    web: {
      accounts: catalog.web.accounts,
      form: catalog.web.form,
      status: catalog.web.status,
      shell: catalog.web.shell,
    },
    categories: { noParent: catalog.categories.noParent },
    home: {
      income: catalog.home.income,
      expenses: catalog.home.expenses,
      allTransactions: catalog.home.allTransactions,
      calendarMonth: catalog.home.calendarMonth,
    },
    transactions: {
      empty: catalog.transactions.empty,
      newTransaction: catalog.transactions.newTransaction,
    },
    targets: { percent: catalog.targets.percent },
    txForm: { balance: catalog.txForm.balance },
  };
}
