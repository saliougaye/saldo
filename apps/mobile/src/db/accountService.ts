import {
  type Account,
  type AccountFormValues,
  accountTypeChangeAllowed,
  amountBufferToMinor,
  type LocalDate,
  type MinorDigits,
  openingBalanceForBank,
  paymentAccountCandidates,
} from '@saldo/core';
import type { Repositories } from './repositories';
import type { RepositoryDatabase } from './repositories/support';

/**
 * «Crea» / «Salva» of the redesign v2 account sheet. The same rules as the web's `saveAccount`: the type does not
 * change (D10); the balance field is the current bank balance, goal money included (§6.22, `accountFormBalance`),
 * and a field that the user did not change keeps the stored opening balance; a card's paying account is one of `paymentAccountCandidates`, or its own.
 */
export function saveAccount(
  db: RepositoryDatabase,
  repos: Repositories,
  input: {
    id: string | null;
    values: AccountFormValues;
    /** The balance field as the sheet opened; null for a new account. */
    initialBuffer: string | null;
    minorDigits: MinorDigits;
    today: LocalDate;
  },
): Account {
  return db.transaction(() => {
    const { values } = input;
    const accounts = repos.accounts.list();
    const existing = input.id === null ? null : repos.accounts.byId(input.id);
    if (
      input.id !== null &&
      (existing === null ||
        existing.deletedAt !== null ||
        existing.type === 'pocket' ||
        existing.archivedAt !== null)
    ) {
      throw new Error(`No account ${input.id}`);
    }
    if (
      values.type === 'pocket' ||
      !accountTypeChangeAllowed(existing?.type ?? null, values.type)
    ) {
      throw new Error('The type of an account does not change');
    }
    const card = values.type === 'credit_card';
    const payment = card ? values.creditPaymentAccountId : null;
    if (
      payment !== null &&
      payment !== existing?.creditPaymentAccountId &&
      !paymentAccountCandidates(accounts, existing?.id ?? null).some((row) => row.id === payment)
    ) {
      throw new Error('Not a paying account');
    }
    const typed = amountBufferToMinor(values.buffer, input.minorDigits);
    const fields = {
      name: values.name.trim(),
      type: values.type,
      institution: values.institution.trim().length > 0 ? values.institution.trim() : null,
      includeInSpendable: values.includeInSpendable,
      colorIndex: values.colorIndex,
      icon: values.icon,
      creditCloseDay: card ? values.creditCloseDay : null,
      creditChargeDay: card ? values.creditChargeDay : null,
      creditPaymentAccountId: payment,
    };
    if (existing === null) {
      // A new account has no transactions: the typed balance is the opening balance.
      return repos.accounts.create({
        ...fields,
        openingBalance: typed,
        archivedAt: null,
        sortOrder: accounts.length,
      });
    }
    const openingBalance =
      values.buffer === input.initialBuffer
        ? existing.openingBalance
        : openingBalanceForBank({
            accountId: existing.id,
            accounts,
            currentBalance: typed,
            txs: repos.transactions.list(),
            today: input.today,
          });
    return repos.accounts.update(existing.id, { ...fields, openingBalance });
  });
}
