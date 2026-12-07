import type { Messages } from '@saldo/i18n';

/** What Profilo → Categorie reads (redesign 3.6): namespaces, not the catalog. */
export type CategoryMessages = Pick<Messages, 'categories' | 'common' | 'colors' | 'kinds'> & {
  web: Pick<Messages['web'], 'categories' | 'form' | 'status'>;
  /** «Modifiche salvate» after an edit; «{n} transazioni» in the archive confirm (3.6i U5). */
  transactions: Pick<
    Messages['transactions'],
    'changesSaved' | 'periodCount_one' | 'periodCount_other'
  >;
  /** «{n} ricorrenze» in the archive confirm (3.6i U5). */
  recurrence: Pick<Messages['recurrence'], 'count_one' | 'count_other'>;
};

export function categoryMessages(catalog: Messages): CategoryMessages {
  return {
    categories: catalog.categories,
    common: catalog.common,
    colors: catalog.colors,
    kinds: catalog.kinds,
    web: { categories: catalog.web.categories, form: catalog.web.form, status: catalog.web.status },
    transactions: {
      changesSaved: catalog.transactions.changesSaved,
      periodCount_one: catalog.transactions.periodCount_one,
      periodCount_other: catalog.transactions.periodCount_other,
    },
    recurrence: {
      count_one: catalog.recurrence.count_one,
      count_other: catalog.recurrence.count_other,
    },
  };
}
