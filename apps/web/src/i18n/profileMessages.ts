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
  | 'tabs'
> & {
  accounts: Pick<Messages['accounts'], 'dayDecrease' | 'dayIncrease' | 'restore' | 'restored'>;
  /** «Modifiche salvate»: the toast after a write. */
  transactions: Pick<Messages['transactions'], 'changesSaved'>;
  admin: Pick<Messages['admin'], 'title' | 'roleAdmin' | 'noEmail' | 'nav' | 'mcp'>;
  web: Pick<
    Messages['web'],
    'profile' | 'preferences' | 'passkeys' | 'connectors' | 'data' | 'account' | 'status' | 'form'
  > & {
    /** The labels of the Account rows and the failure line of its forms. */
    auth: Pick<Messages['web']['auth'], 'nameLabel' | 'emailLabel' | 'genericError'>;
    /** Obiettivi: the closed goals' title, the restore errors, the line without an account. */
    accounts: Pick<
      Messages['web']['accounts'],
      | 'closedGoals'
      | 'goalNeedsAccount'
      | 'error_invalid'
      | 'error_notFound'
      | 'error_conflict'
      | 'error_holdsGoals'
      | 'error_parentArchived'
      | 'error_unexpected'
    >;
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
    tabs: catalog.tabs,
    accounts: {
      dayDecrease: catalog.accounts.dayDecrease,
      dayIncrease: catalog.accounts.dayIncrease,
      restore: catalog.accounts.restore,
      restored: catalog.accounts.restored,
    },
    transactions: { changesSaved: catalog.transactions.changesSaved },
    admin: {
      title: catalog.admin.title,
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
      accounts: {
        closedGoals: catalog.web.accounts.closedGoals,
        goalNeedsAccount: catalog.web.accounts.goalNeedsAccount,
        error_invalid: catalog.web.accounts.error_invalid,
        error_notFound: catalog.web.accounts.error_notFound,
        error_conflict: catalog.web.accounts.error_conflict,
        error_holdsGoals: catalog.web.accounts.error_holdsGoals,
        error_parentArchived: catalog.web.accounts.error_parentArchived,
        error_unexpected: catalog.web.accounts.error_unexpected,
      },
    },
  };
}
