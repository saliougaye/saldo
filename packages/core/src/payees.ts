// packages/core/src/payees.ts
import { compareLocalDate, diffDays, type LocalDate } from './dates';
import type { Transaction } from './entities';
import { RECENTS_WINDOW_DAYS } from './recents';

type PayeeSource = Pick<Transaction, 'kind' | 'date' | 'description' | 'accountId' | 'categoryId'>;

export interface PayeeSuggestion {
  /** The spelling of the most recent use. */
  description: string;
  kind: 'expense' | 'income';
  /** What the most recent use had: choosing the payee fills them (docs/redesign.md 2.3, «Dove» remembers). */
  categoryId: string | null;
  accountId: string;
  count: number;
  lastDate: LocalDate;
}

const keyOf = (description: string): string => description.trim().toLowerCase();

/** Every payee once, with what its most recent use had. Transfers and blank descriptions are not payees. */
function payees(transactions: readonly PayeeSource[]): PayeeSuggestion[] {
  const byKey = new Map<string, PayeeSuggestion>();
  for (const tx of transactions) {
    if (tx.kind === 'transfer') continue;
    const key = keyOf(tx.description);
    if (key === '') continue;
    const seen = byKey.get(key);
    if (seen === undefined) {
      byKey.set(key, {
        description: tx.description.trim(),
        kind: tx.kind,
        categoryId: tx.categoryId,
        accountId: tx.accountId,
        count: 1,
        lastDate: tx.date,
      });
      continue;
    }
    seen.count += 1;
    // `>=`: a later transaction of the same day is the more recent use.
    if (compareLocalDate(tx.date, seen.lastDate) >= 0) {
      seen.description = tx.description.trim();
      seen.kind = tx.kind;
      seen.categoryId = tx.categoryId;
      seen.accountId = tx.accountId;
      seen.lastDate = tx.date;
    }
  }
  return [...byKey.values()];
}

const byUse = (a: PayeeSuggestion, b: PayeeSuggestion): number =>
  b.count - a.count ||
  compareLocalDate(b.lastDate, a.lastDate) ||
  a.description.localeCompare(b.description);

/**
 * The payees whose name holds `query`, for the «Dove» field. Names that start with the query come first,
 * then the most used, then the most recent.
 */
export function payeeSuggestions(
  transactions: readonly PayeeSource[],
  query: string,
  limit = 6,
): PayeeSuggestion[] {
  const needle = keyOf(query);
  if (needle === '') return [];
  return payees(transactions)
    .filter((payee) => keyOf(payee.description).includes(needle))
    .sort((a, b) => {
      const starts =
        Number(keyOf(b.description).startsWith(needle)) -
        Number(keyOf(a.description).startsWith(needle));
      return starts || byUse(a, b);
    })
    .slice(0, limit);
}

/**
 * The quick chips of the add bar («Mercato», «Bar»): the payees used in the last 90 days, most used first.
 * A transaction after `today` is scheduled, not a habit.
 */
export function recentPayees(
  transactions: readonly PayeeSource[],
  today: LocalDate,
  limit = 3,
): PayeeSuggestion[] {
  const recent = transactions.filter((tx) => {
    const age = diffDays(tx.date, today);
    return age >= 0 && age <= RECENTS_WINDOW_DAYS;
  });
  return payees(recent).sort(byUse).slice(0, limit);
}
