import type { LocalDate } from '../dates';
import type { Account, Transaction, TransactionKind } from '../entities';
// The same comparison form the transaction search uses: lowercase, unaccented, single-spaced.
import { normalizeText } from '../filters';
import type { MinorUnits } from '../money';

/**
 * §11.3: `date | amount | kind | description | account`. Importing the same file twice must change
 * nothing the second time, and this is what "the same transaction" means — no id is available,
 * since the other app's ids are not ours.
 */
export function transactionFingerprint(input: {
  date: LocalDate;
  amount: MinorUnits;
  kind: TransactionKind;
  description: string;
  accountName: string;
}): string {
  return [
    input.date,
    String(input.amount),
    input.kind,
    normalizeText(input.description),
    normalizeText(input.accountName),
  ].join('|');
}

/**
 * §11.3: the fingerprint of each stored transaction, so that an import plan knows what a second run of the same file
 * skips. The fingerprint uses the account's name, because the file has no ids of ours. A transfer has no importable
 * equivalent: the importer makes only expenses and income. Pass live rows only. The web and the phone use it.
 */
export function storedFingerprints(
  accounts: readonly Pick<Account, 'id' | 'name'>[],
  transactions: readonly Pick<
    Transaction,
    'kind' | 'date' | 'amount' | 'description' | 'accountId'
  >[],
): Set<string> {
  const accountName = new Map(accounts.map((account) => [account.id, account.name]));
  const fingerprints = new Set<string>();
  for (const row of transactions) {
    if (row.kind === 'transfer') continue;
    fingerprints.add(
      transactionFingerprint({
        date: row.date,
        amount: row.amount,
        kind: row.kind,
        description: row.description,
        accountName: accountName.get(row.accountId) ?? '',
      }),
    );
  }
  return fingerprints;
}
