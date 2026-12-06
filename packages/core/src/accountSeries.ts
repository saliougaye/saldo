import { type DateRange, isWithin } from './cycle';
import { addMonths, daysInMonth, type LocalDate, makeLocalDate, parseLocalDate } from './dates';
import type { Account } from './entities';
import type { LedgerTx } from './ledger';
import type { MinorUnits } from './money';
import { bankAccountIds, isPocket } from './pockets';

/** Signed effect of one transaction on one account, both legs of a transfer included (§5.3). */
export function accountEffect(tx: LedgerTx, accountId: string): MinorUnits {
  let effect = 0;
  if (tx.accountId === accountId) effect += tx.kind === 'income' ? tx.amount : -tx.amount;
  if (tx.kind === 'transfer' && tx.toAccountId === accountId) effect += tx.amount;
  return effect;
}

export interface MonthEndBalancesInput {
  accountId: string;
  openingBalance: MinorUnits;
  txs: readonly LedgerTx[];
  today: LocalDate;
  /** How many months the sparkline covers, ending with the current one (§6.10). */
  months: number;
}

/**
 * Balance at the end of each of the last `months` months, the last point being the balance today
 * (§6.10). `excludeFromTotals` still counts: it hides a row from cycle totals, not from balances.
 */
export function monthEndBalances(input: MonthEndBalancesInput): MinorUnits[] {
  const { accountId, openingBalance, txs, today, months } = input;
  return monthEndDates(today, months).map((cutoff) => {
    let balance = openingBalance;
    for (const tx of txs) {
      if (tx.date > cutoff) continue;
      balance += accountEffect(tx, accountId);
    }
    return balance;
  });
}

/**
 * The last day of each of the last `months` months, the current month cut at today: the dates of the points of
 * `monthEndBalances`, `netWorthSeries` and `bankBalanceSeries`, for their month labels.
 */
export function monthEndDates(today: LocalDate, months: number): LocalDate[] {
  const { year, month } = parseLocalDate(today);
  const cutoffs: LocalDate[] = [];
  for (let back = months - 1; back >= 0; back -= 1) {
    const ym = addMonths({ year, month }, -back);
    const monthEnd = makeLocalDate(ym.year, ym.month, daysInMonth(ym.year, ym.month));
    cutoffs.push(monthEnd > today ? today : monthEnd);
  }
  return cutoffs;
}

/** The pocket fields that tell which accounts belong to a bank account. */
type GroupAccount = Pick<Account, 'id' | 'type' | 'archivedAt' | 'openingBalance'> & {
  parentAccountId?: string | null;
};

/** Signed effect of one row on a group of accounts: a transfer between two accounts of the group is 0. */
function groupEffect(tx: LedgerTx, ids: ReadonlySet<string>): MinorUnits {
  let effect = 0;
  if (ids.has(tx.accountId)) effect += tx.kind === 'income' ? tx.amount : -tx.amount;
  if (tx.kind === 'transfer' && tx.toAccountId !== null && ids.has(tx.toAccountId)) {
    effect += tx.amount;
  }
  return effect;
}

/** The month-end balances of a group of accounts, summed. */
function groupMonthEnds(
  members: readonly GroupAccount[],
  txs: readonly LedgerTx[],
  today: LocalDate,
  months: number,
): MinorUnits[] {
  const ids = new Set(members.map((account) => account.id));
  const opening = members.reduce((sum, account) => sum + account.openingBalance, 0);
  return monthEndDates(today, months).map((cutoff) => {
    let balance = opening;
    for (const tx of txs) {
      if (tx.date > cutoff) continue;
      balance += groupEffect(tx, ids);
    }
    return balance;
  });
}

/**
 * «Patrimonio complessivo» at the end of each of the last `months` months (redesign 3.4, §5.3): the live accounts and
 * every pocket they ever held (`bankAccountIds`), so the money of a goal before its close makes no dip. An archived
 * account does not count, as in `netWorth` (3.6i, U1). A closed goal holds zero, so the last point is the net worth of
 * today.
 */
export function netWorthSeries(input: {
  accounts: readonly GroupAccount[];
  txs: readonly LedgerTx[];
  today: LocalDate;
  months: number;
}): MinorUnits[] {
  const ids = new Set(
    input.accounts
      .filter((account) => account.archivedAt === null && !isPocket(account))
      .flatMap((account) => bankAccountIds(input.accounts, account.id)),
  );
  const members = input.accounts.filter((account) => ids.has(account.id));
  return groupMonthEnds(members, input.txs, input.today, input.months);
}

/**
 * «Ultimi 8 mesi» of an account detail (§6.10): its bank balance at each month end, the account and every pocket
 * it ever held (`bankAccountIds`). The last point is `bankBalance` of today.
 */
export function bankBalanceSeries(input: {
  accounts: readonly GroupAccount[];
  accountId: string;
  txs: readonly LedgerTx[];
  today: LocalDate;
  months: number;
}): MinorUnits[] {
  const ids = new Set(bankAccountIds(input.accounts, input.accountId));
  const members = input.accounts.filter((account) => ids.has(account.id));
  return groupMonthEnds(members, input.txs, input.today, input.months);
}

export interface AccountFlows {
  /** «Entrate»: the income of the account and of its pockets. */
  income: MinorUnits;
  /** «Uscite»: the expenses of the account and of its pockets. */
  expenses: MinorUnits;
  /** `income − expenses`: «{±x} in questo periodo» on the account row. */
  net: MinorUnits;
}

/**
 * «Entrate» and «Uscite» of one account (redesign 3.4, §5.3): its income and its expenses in `range`, up to `today`.
 * The account and its pockets are one bank account (`bankAccountIds`), so an expense from a goal counts. Transfers do
 * not count, in or out: the user decided this on 2026-12-06 (3.6i, U2). A row with `excludeFromTotals` does not count.
 */
export function accountPeriodFlows(input: {
  accounts: readonly GroupAccount[];
  accountId: string;
  txs: readonly LedgerTx[];
  range: DateRange;
  today: LocalDate;
}): AccountFlows {
  const ids = new Set(bankAccountIds(input.accounts, input.accountId));
  let income = 0;
  let expenses = 0;
  for (const tx of input.txs) {
    if (tx.kind === 'transfer' || tx.excludeFromTotals) continue;
    if (tx.date > input.today || !isWithin(input.range, tx.date)) continue;
    if (!ids.has(tx.accountId)) continue;
    if (tx.kind === 'income') income += tx.amount;
    else expenses += tx.amount;
  }
  return { income, expenses, net: income - expenses };
}

/** «Ultimo movimento il …» (redesign 3.4): the latest date, up to today, of a row in or out of the account. */
export function lastMovementDate(
  accountId: string,
  txs: readonly LedgerTx[],
  today: LocalDate,
): LocalDate | null {
  let last: LocalDate | null = null;
  for (const tx of txs) {
    if (tx.date > today) continue;
    if (tx.accountId !== accountId && tx.toAccountId !== accountId) continue;
    if (last === null || tx.date > last) last = tx.date;
  }
  return last;
}

export interface OpeningBalanceInput {
  accountId: string;
  /** What the user typed as the balance right now. */
  currentBalance: MinorUnits;
  txs: readonly LedgerTx[];
  today: LocalDate;
}

/**
 * The `openingBalance` to store so the account's computed balance equals what the user typed
 * (§6.22): the balance formula run backwards. Editing a *current* balance is what people mean; the
 * opening balance is an implementation detail they never see.
 */
export function openingBalanceForCurrent(input: OpeningBalanceInput): MinorUnits {
  const { accountId, currentBalance, txs, today } = input;
  let effects = 0;
  for (const tx of txs) {
    if (tx.date > today) continue;
    effects += accountEffect(tx, accountId);
  }
  return currentBalance - effects;
}
