import type { Messages } from '@saldo/i18n';

/** What Profilo → Categorie reads (redesign 3.6): namespaces, not the catalog. */
export type CategoryMessages = Pick<Messages, 'categories' | 'common' | 'colors'> & {
  web: Pick<Messages['web'], 'categories' | 'form' | 'status'>;
  /** «Modifiche salvate» after an edit. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
};

export function categoryMessages(catalog: Messages): CategoryMessages {
  return {
    categories: catalog.categories,
    common: catalog.common,
    colors: catalog.colors,
    web: { categories: catalog.web.categories, form: catalog.web.form, status: catalog.web.status },
    transactions: { changesSaved: catalog.transactions.changesSaved },
  };
}
