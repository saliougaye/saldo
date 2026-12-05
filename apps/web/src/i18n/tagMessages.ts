import type { Messages } from '@saldo/i18n';

/** What Profilo → Tag reads (redesign 3.6): namespaces, not the catalog. */
export type TagMessages = Pick<Messages, 'tags' | 'common'> & {
  web: Pick<Messages['web'], 'tags' | 'form' | 'status'>;
  /** «Modifiche salvate» after a rename. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
  /** Kept for the old `TagForm.tsx` until Task 6 deletes it. */
  csvImport: Pick<Messages['csvImport'], 'seeTransactions'>;
};

export function tagMessages(catalog: Messages): TagMessages {
  return {
    tags: catalog.tags,
    common: catalog.common,
    web: { tags: catalog.web.tags, form: catalog.web.form, status: catalog.web.status },
    transactions: { changesSaved: catalog.transactions.changesSaved },
    csvImport: { seeTransactions: catalog.csvImport.seeTransactions },
  };
}
