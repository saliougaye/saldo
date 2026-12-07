import type { Messages } from '@saldo/i18n';

/**
 * The part of a catalog that the Home islands read (0.3e-1's decision 7): a client component gets these
 * namespaces, not the seven catalogs, and builds its own `t` over them with `makeTranslator`. The functions of
 * the composer's strings (`periodLine`, `shortDate`, `monthTitle`) cannot cross the server boundary, so the
 * island builds them from these templates.
 */
export type HomeMessages = Pick<
  Messages,
  'home' | 'targets' | 'txForm' | 'transactions' | 'common' | 'tabs' | 'calendar' | 'recurrence'
> & {
  web: Pick<Messages['web'], 'status' | 'composer' | 'form' | 'shell' | 'periodPicker'>;
  /** «Per iniziare» names the action of an account step that is not done. */
  accounts: Pick<Messages['accounts'], 'newAccount'>;
};

export function homeMessages(catalog: Messages): HomeMessages {
  return {
    home: catalog.home,
    targets: catalog.targets,
    txForm: catalog.txForm,
    transactions: catalog.transactions,
    common: catalog.common,
    tabs: catalog.tabs,
    calendar: catalog.calendar,
    recurrence: catalog.recurrence,
    web: {
      status: catalog.web.status,
      composer: catalog.web.composer,
      form: catalog.web.form,
      shell: catalog.web.shell,
      periodPicker: catalog.web.periodPicker,
    },
    accounts: { newAccount: catalog.accounts.newAccount },
  };
}
