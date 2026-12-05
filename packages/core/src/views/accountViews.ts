import {
  type AccountFlows,
  accountPeriodFlows,
  bankBalanceSeries,
  lastMovementDate,
  netWorthSeries,
} from '../accountSeries';
import {
  accountBalances,
  accountGroups,
  type CreditCardBox,
  creditCardBox,
  creditCardDue,
  netWorth,
  nextCreditChargeDate,
  paymentAccountCandidates,
  spendableTotal,
} from '../accounts';
import type { DateRange } from '../cycle';
import type { LocalDate } from '../dates';
import type { Account } from '../entities';
import {
  type ClosedGoalSummary,
  type ClosedGoalTx,
  canRestoreGoal,
  closedGoalSummary,
} from '../goalPlans';
import { goalRatio } from '../goals';
import { type GoalCardStatus, goalCardStatus } from '../goalTargets';
import type { LedgerTx } from '../ledger';
import type { MinorUnits } from '../money';
import { type PeriodDef, periodContaining } from '../period';
import { bankBalance, isPocket, pocketsOf } from '../pockets';
import { type GoalView, goalViews } from './goalViews';

/** The months of every line of Conti: the net worth, the rows and the detail (§6.10). */
export const ACCOUNT_TREND_MONTHS = 8;

/** «Archivio» counts the archived accounts and the closed goals (redesign 3.4). */
export function archiveCount(accounts: readonly Pick<Account, 'archivedAt'>[]): number {
  return accounts.filter((account) => account.archivedAt !== null).length;
}

/** One row of «Da spendere» or «Risparmi e investimenti». */
export interface OverviewRow {
  account: Account;
  /** What the bank shows: the account and its open goals (§5.14). */
  balance: MinorUnits;
  /** The account alone: «{x} liberi» when it holds goals. */
  free: MinorUnits;
  /** The open goals inside it: «{n} obiettivi». */
  goalCount: number;
  /** The bank balance at each month end (`bankBalanceSeries`): the sparkline of the web row. */
  series: MinorUnits[];
  /** «{±x} in questo periodo»: `accountPeriodFlows().net` of the current period. */
  periodNet: MinorUnits;
  /** A credit card with a charge day: «Addebito il {date} su {account}». Null otherwise. */
  charge: { date: LocalDate; paymentAccountId: string | null } | null;
}

export interface AccountsOverview {
  netWorth: MinorUnits;
  spendable: MinorUnits;
  /** The net worth of the last 8 months, and «{±x} in 8 mesi» (last point − first point). */
  trend: { points: MinorUnits[]; change: MinorUnits };
  spending: OverviewRow[];
  savings: OverviewRow[];
  /** «Obiettivi»: the open goals with their progress, in the accounts' order. */
  goals: GoalView[];
  /** «{n} indietro · {n} raggiunto». */
  goalStatus: GoalCardStatus;
  archiveCount: number;
  /** The current period: the range of `periodNet` and of «Entrate» / «Uscite». */
  period: DateRange;
}

/** Conti (redesign 3.4): what the list of both apps shows. `txs` may hold rows after today. */
export function accountsOverview(input: {
  accounts: readonly Account[];
  txs: readonly LedgerTx[];
  today: LocalDate;
  def: PeriodDef;
}): AccountsOverview {
  const { accounts, txs, today, def } = input;
  const balances = accountBalances(accounts, txs, today);
  const period = periodContaining(def, today);
  const points = netWorthSeries({ accounts, txs, today, months: ACCOUNT_TREND_MONTHS });
  const row = (account: Account): OverviewRow => {
    const payment =
      account.type === 'credit_card'
        ? paymentAccountCandidates(accounts, account.id).find(
            (candidate) => candidate.id === account.creditPaymentAccountId,
          )
        : undefined;
    return {
      account,
      balance: bankBalance(accounts, balances, account.id),
      free: balances.get(account.id) ?? 0,
      goalCount: pocketsOf(accounts, account.id).length,
      series: bankBalanceSeries({
        accounts,
        accountId: account.id,
        txs,
        today,
        months: ACCOUNT_TREND_MONTHS,
      }),
      periodNet: accountPeriodFlows({ accounts, accountId: account.id, txs, range: period, today })
        .net,
      charge:
        account.type === 'credit_card' && account.creditChargeDay !== null
          ? {
              date: nextCreditChargeDate(account.creditChargeDay, today),
              paymentAccountId: payment?.id ?? null,
            }
          : null,
    };
  };
  const groups = accountGroups(accounts);
  const goals = goalViews(accounts, txs, today, def);
  return {
    netWorth: netWorth(accounts, balances),
    spendable: spendableTotal(accounts, balances),
    trend: { points, change: (points[points.length - 1] ?? 0) - (points[0] ?? 0) },
    spending: groups.spending.map(row),
    savings: groups.savings.map(row),
    goals,
    goalStatus: goalCardStatus(
      goals.map((view) => ({ id: view.account.id, progress: view.progress })),
    ),
    archiveCount: archiveCount(accounts),
    period,
  };
}

/** The detail of one account (§6.10, redesign 3.4): live or archived. */
export interface AccountDetail {
  account: Account;
  archived: boolean;
  /** «Saldo attuale»: the bank balance. */
  balance: MinorUnits;
  /** The account alone: «Liberi {x}» under the goals split. */
  free: MinorUnits;
  /** «Da rimborsare»: a credit card in debt. Null otherwise. */
  due: MinorUnits | null;
  /** The goals split: each open goal and what it holds. Empty without goals. */
  goals: { account: Account; saved: MinorUnits }[];
  /** «{n} obiettivi {x}» under the split: what the open goals hold together (`balance − free`). */
  inGoals: MinorUnits;
  /** «Entrate» / «Uscite» of `period`. */
  flows: AccountFlows;
  period: DateRange;
  /** «Ultimi 8 mesi»: the bank balance at each month end. */
  series: MinorUnits[];
  /** The card box. Null for any other account. */
  card: CreditCardBox | null;
  /** «Ultimo movimento il …». Null without a row. */
  lastMovement: LocalDate | null;
}

/**
 * The detail of `accountId`, or null for a missing id or a pocket (a goal has its own detail). `txs` must hold
 * the rows after today: a payment scheduled for the charge day settles the card's statement.
 */
export function accountDetailView(input: {
  accounts: readonly Account[];
  txs: readonly LedgerTx[];
  accountId: string;
  today: LocalDate;
  def: PeriodDef;
}): AccountDetail | null {
  const { accounts, txs, accountId, today, def } = input;
  const account = accounts.find((candidate) => candidate.id === accountId);
  if (account === undefined || isPocket(account)) return null;
  const balances = accountBalances(accounts, txs, today);
  const balance = bankBalance(accounts, balances, account.id);
  const free = balances.get(account.id) ?? 0;
  const period = periodContaining(def, today);
  return {
    account,
    archived: account.archivedAt !== null,
    balance,
    free,
    due: account.type === 'credit_card' && balance < 0 ? creditCardDue(balance) : null,
    goals: pocketsOf(accounts, account.id).map((pocket) => ({
      account: pocket,
      saved: balances.get(pocket.id) ?? 0,
    })),
    inGoals: balance - free,
    flows: accountPeriodFlows({ accounts, accountId: account.id, txs, range: period, today }),
    period,
    series: bankBalanceSeries({
      accounts,
      accountId: account.id,
      txs,
      today,
      months: ACCOUNT_TREND_MONTHS,
    }),
    card: account.type === 'credit_card' ? creditCardBox(account, accounts, txs, today) : null,
    lastMovement: lastMovementDate(account.id, txs, today),
  };
}

export interface ArchivedAccountItem {
  account: Account;
  /** «archiviato il {date}». */
  archivedOn: LocalDate;
  /** «Saldo al {date}»: the balance today, which is the balance at the archive unless rows came after. */
  balance: MinorUnits;
  lastMovement: LocalDate | null;
}

export interface ClosedGoalItem {
  account: Account;
  parent: Account | undefined;
  /** «chiuso il {date}». */
  closedOn: LocalDate;
  summary: ClosedGoalSummary;
  target: MinorUnits;
  /** `summary.saved / target`: the faded ring and «{pct}%». */
  ratio: number;
  /** False while its account is archived (§5.14). */
  canRestore: boolean;
}

export interface ArchiveList {
  accounts: ArchivedAccountItem[];
  goals: ClosedGoalItem[];
  count: number;
}

/**
 * «Archivio» (redesign 3.4): the archived accounts and the closed goals, the newest first. `dayOf` turns an
 * `archivedAt` instant into the user's day: the web reads the user's time zone, the phone the device's. `txs`
 * carry `createdAt`: it tells the close movement of a goal from the user's rows of the same day (`closedGoalSummary`).
 */
export function archiveList(input: {
  accounts: readonly Account[];
  txs: readonly ClosedGoalTx[];
  today: LocalDate;
  dayOf: (iso: string) => LocalDate;
}): ArchiveList {
  const { accounts, txs, today, dayOf } = input;
  const balances = accountBalances(accounts, txs, today);
  const archived = accounts
    .flatMap((account) =>
      account.archivedAt === null ? [] : [{ account, at: account.archivedAt }],
    )
    .sort((a, b) => b.at.localeCompare(a.at) || a.account.id.localeCompare(b.account.id));
  return {
    accounts: archived
      .filter(({ account }) => !isPocket(account))
      .map(({ account, at }) => ({
        account,
        archivedOn: dayOf(at),
        balance: balances.get(account.id) ?? 0,
        lastMovement: lastMovementDate(account.id, txs, today),
      })),
    goals: archived
      .filter(({ account }) => isPocket(account))
      .map(({ account, at }) => {
        const closedOn = dayOf(at);
        const summary = closedGoalSummary(account, txs, closedOn);
        const target = account.goalTarget ?? 0;
        return {
          account,
          parent: accounts.find((candidate) => candidate.id === account.parentAccountId),
          closedOn,
          summary,
          target,
          ratio: goalRatio(summary.saved, target),
          canRestore: canRestoreGoal(account, accounts),
        };
      }),
    count: archiveCount(accounts),
  };
}
