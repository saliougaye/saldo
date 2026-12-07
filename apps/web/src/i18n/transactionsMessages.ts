import type { Messages } from '@saldo/i18n';

/**
 * The part of a catalog that the Transactions islands read (0.3e-1's decision 7): the list, the facets, the
 * row form, the full form of `?new` (`FormMessages`) and the composer that Home shares. The island builds its
 * own `t` over these namespaces with `makeTranslator`.
 */
export type TransactionsMessages = Pick<
  Messages,
  'transactions' | 'txForm' | 'kinds' | 'common' | 'calendar' | 'recurrence' | 'quickAdd'
> & {
  web: Pick<Messages['web'], 'status' | 'composer' | 'form' | 'shell' | 'periodPicker'>;
  /** The composer's toast for a date in another period, and the meta of the page head. */
  home: Pick<Messages['home'], 'addedToPeriod' | 'barForDay' | 'dayOf' | 'closedCycle'>;
  /** «Conti» over the account facet; the full form marks an archived account. */
  accounts: Pick<Messages['accounts'], 'title' | 'archivedBadge'>;
  /** «Categorie» over the category facet; the full form marks an archived category. */
  categories: Pick<Messages['categories'], 'title' | 'archivedBadge'>;
  /** «Uscite» and «Entrate» of the facet «Tipo». */
  stats: Pick<Messages['stats'], 'expenses' | 'income'>;
};

export function transactionsMessages(catalog: Messages): TransactionsMessages {
  return {
    transactions: catalog.transactions,
    txForm: catalog.txForm,
    kinds: catalog.kinds,
    common: catalog.common,
    calendar: catalog.calendar,
    recurrence: catalog.recurrence,
    quickAdd: catalog.quickAdd,
    web: {
      status: catalog.web.status,
      composer: catalog.web.composer,
      form: catalog.web.form,
      shell: catalog.web.shell,
      periodPicker: catalog.web.periodPicker,
    },
    home: {
      addedToPeriod: catalog.home.addedToPeriod,
      barForDay: catalog.home.barForDay,
      dayOf: catalog.home.dayOf,
      closedCycle: catalog.home.closedCycle,
    },
    accounts: { title: catalog.accounts.title, archivedBadge: catalog.accounts.archivedBadge },
    categories: {
      title: catalog.categories.title,
      archivedBadge: catalog.categories.archivedBadge,
    },
    stats: { expenses: catalog.stats.expenses, income: catalog.stats.income },
  };
}
