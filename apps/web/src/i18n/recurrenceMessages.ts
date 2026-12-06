import type { Messages } from '@saldo/i18n';

/** What Profilo → Ricorrenti reads (redesign 3.6): namespaces, not the catalog. */
export type RecurrenceMessages = Pick<Messages, 'recurrence' | 'common'> & {
  web: Pick<Messages['web'], 'form' | 'status'>;
  /** «Importo», «Nome» of the form. */
  txForm: Pick<Messages['txForm'], 'amount' | 'description'>;
  /** The title of a transfer series without a description (core `recurrenceTitle`, review 3.6 R6). */
  kinds: Pick<Messages['kinds'], 'transfer'>;
};

export function recurrenceMessages(catalog: Messages): RecurrenceMessages {
  return {
    recurrence: catalog.recurrence,
    common: catalog.common,
    web: { form: catalog.web.form, status: catalog.web.status },
    txForm: { amount: catalog.txForm.amount, description: catalog.txForm.description },
    kinds: { transfer: catalog.kinds.transfer },
  };
}
