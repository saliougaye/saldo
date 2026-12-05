import type { Messages } from '@saldo/i18n';

/**
 * What the Profile frame and its 3.6b pages read: whole namespaces, as the frame and six pages share them. 3.6c,
 * 3.6d and 3.6e pass their own messages to their islands.
 */
export type ProfileMessages = Pick<
  Messages,
  | 'common'
  | 'profile'
  | 'period'
  | 'settings'
  | 'timeZone'
  | 'currencyPicker'
  | 'goals'
  | 'categories'
  | 'tags'
  | 'budgets'
  | 'recurrence'
  | 'sync'
> & {
  accounts: Pick<Messages['accounts'], 'dayDecrease' | 'dayIncrease'>;
  /** «Modifiche salvate»: the toast after a write. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
  admin: Pick<Messages['admin'], 'roleAdmin' | 'noEmail' | 'nav' | 'mcp'>;
  web: Pick<
    Messages['web'],
    'profile' | 'preferences' | 'passkeys' | 'connectors' | 'data' | 'account' | 'status' | 'form'
  > & {
    /** The labels of the Account rows and the failure line of its forms. */
    auth: Pick<Messages['web']['auth'], 'nameLabel' | 'emailLabel' | 'genericError'>;
  };
};

export function profileMessages(catalog: Messages): ProfileMessages {
  return {
    common: catalog.common,
    profile: catalog.profile,
    period: catalog.period,
    settings: catalog.settings,
    timeZone: catalog.timeZone,
    currencyPicker: catalog.currencyPicker,
    goals: catalog.goals,
    categories: catalog.categories,
    tags: catalog.tags,
    budgets: catalog.budgets,
    recurrence: catalog.recurrence,
    sync: catalog.sync,
    accounts: {
      dayDecrease: catalog.accounts.dayDecrease,
      dayIncrease: catalog.accounts.dayIncrease,
    },
    transactions: { changesSaved: catalog.transactions.changesSaved },
    admin: {
      roleAdmin: catalog.admin.roleAdmin,
      noEmail: catalog.admin.noEmail,
      nav: catalog.admin.nav,
      mcp: catalog.admin.mcp,
    },
    web: {
      profile: catalog.web.profile,
      preferences: catalog.web.preferences,
      passkeys: catalog.web.passkeys,
      connectors: catalog.web.connectors,
      data: catalog.web.data,
      account: catalog.web.account,
      status: catalog.web.status,
      form: catalog.web.form,
      auth: {
        nameLabel: catalog.web.auth.nameLabel,
        emailLabel: catalog.web.auth.emailLabel,
        genericError: catalog.web.auth.genericError,
      },
    },
  };
}
