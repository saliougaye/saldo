import type { Messages } from '@saldo/i18n';

/** What Profilo → Ricorrenti reads (redesign 3.6): namespaces, not the catalog. */
export type RecurrenceMessages = Pick<Messages, 'recurrence' | 'common'> & {
  web: Pick<Messages['web'], 'form' | 'status'>;
  /** «Importo», «Nome» of the form. */
  txForm: Pick<Messages['txForm'], 'amount' | 'description'>;
};

export function recurrenceMessages(catalog: Messages): RecurrenceMessages {
  return {
    recurrence: catalog.recurrence,
    common: catalog.common,
    web: { form: catalog.web.form, status: catalog.web.status },
    txForm: { amount: catalog.txForm.amount, description: catalog.txForm.description },
  };
}
