import type { Messages } from '@saldo/i18n';

/**
 * What the first-run island reads (redesign 3.7c, 3.7a A11): the steps, the tiles, the preview of Home, and the
 * 3.6e import pieces of the import path (`csvImport`, `io.importSection`, `common.and`). `recurrence.change` is the
 * «Cambia» of the currency line (C6).
 */
export type OnboardingMessages = Pick<
  Messages,
  'onboarding' | 'period' | 'accountTypes' | 'seed' | 'common' | 'currencyPicker' | 'csvImport'
> & {
  accounts: Pick<Messages['accounts'], 'namePlaceholder'>;
  home: Pick<Messages['home'], 'remaining' | 'dayOf' | 'noMovementNote'>;
  recurrence: Pick<Messages['recurrence'], 'change'>;
  io: Pick<Messages['io'], 'importSection'>;
  web: Pick<Messages['web'], 'form' | 'status'>;
};

export function onboardingMessages(catalog: Messages): OnboardingMessages {
  return {
    onboarding: catalog.onboarding,
    period: catalog.period,
    accountTypes: catalog.accountTypes,
    seed: catalog.seed,
    common: catalog.common,
    currencyPicker: catalog.currencyPicker,
    csvImport: catalog.csvImport,
    accounts: { namePlaceholder: catalog.accounts.namePlaceholder },
    home: {
      remaining: catalog.home.remaining,
      dayOf: catalog.home.dayOf,
      noMovementNote: catalog.home.noMovementNote,
    },
    recurrence: { change: catalog.recurrence.change },
    io: { importSection: catalog.io.importSection },
    web: { form: catalog.web.form, status: catalog.web.status },
  };
}
