# Redesign v2 — 3.4a Accounts and archive: core rules, line geometry and strings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the `@saldo/core` rules, the `@saldo/ui` line geometry and the strings that the new Conti and
«Archivio» need on the web and on the phone (`docs/redesign.md` 3.4). Amend the POC spec where 3.4 changes a rule.

**Architecture:** `netWorth` counts archived accounts. New rules go next to the rules that they extend:
`accountGroups` and `creditCardBox` in `accounts.ts`; `netWorthSeries`, `bankBalanceSeries`,
`accountPeriodFlows`, `lastMovementDate` and `monthEndDates` in `accountSeries.ts`; `bankAccountIds` in `pockets.ts`;
`closedGoalSummary`, `goalRestoreSnapshot` and `canUndoGoalRestore` in `goalPlans.ts`. One new view file,
`views/accountViews.ts`, composes them into the three things that both apps show: `accountsOverview`,
`accountDetailView` and `archiveList`. `@saldo/ui` gets `balanceLineGeometry` for the 8-month line with an axis.
This plan changes no screen.

**Tech Stack:** TypeScript strict, Vitest, `@saldo/core`, `@saldo/ui`, `@saldo/i18n`.

**Branch:** `redesign/3-4-accounts` (already checked out). Do not push.

**Order:** This plan is first. Plans 3.4b (web) and 3.4c (Expo) build on its commits and then run in parallel
in the same checkout.

**Source of the rules:** the mockup `docs/design/redesign-v2/conti.html`, sources in
`docs/design/redesign-v2/.src-conti/` (gitignored: the folder can be missing on your machine). The functions:
`subOf` and `lineChart` (`conti.js` 44–62), `inOut` (`conti.js` 96–99), `archDetail` and the restore
(`archived.js` 18–53). The research of this feature is in the plan header of 3.4b and 3.4c; you do not need it.

## Decisions

The planner took these decisions on 2026-12-05. The user has not confirmed them yet. They go to the user for a last confirmation with the report.

- **Q1/Q2. Archived accounts count in the net worth everywhere.** `netWorth` itself changes (one rule).
  `spendableTotal` stays on the live accounts. The 8-month net-worth series includes the archived accounts.
  The knock-on is accepted: the start balance of «A fine periodo» in Statistics, the MCP tools `list_accounts`
  and `get_forecast`, and `netWorthChange` of the recap all include the archived balances.
- **Q3/Q4. «Entrate» and «Uscite» of an account detail are the account's own flows** (`accountPeriodFlows`):
  transfers included, rows with `excludeFromTotals` skipped, the current period, up to today.
- **Q5. The trailing figure of an account row is the period net** (`accountPeriodFlows().net`) with the existing
  key `accounts.periodDelta`.
- **Q9. «Archivio» shows the archived accounts and the closed goals**, with one core rule for both apps
  (`archiveList`, which replaces the web's `archivedView.ts`).
- **Q10. «Annulla» after a goal restore writes back `archivedAt`, `goalStartDate` and `goalDeadline`**
  (`goalRestoreSnapshot`).
- **Q11. `closedGoalSummary` returns `{ saved, spent, returned }`.** A row shows the larger of `spent` and
  `returned`. The detail names both when both are above 0 (`goals.closedMixedSentence`).
- **Q13. «Obiettivi» is a group of its own.** The parent row reads «{n} obiettivi · {x} liberi». The detail has a
  split bar.
- **Q16. The archive confirm takes the new copy** (`accounts.archiveConfirmTitle`, `accounts.archiveConfirmBody`).
- **Q17. The goal presets keep the existing keys** (`goals.preset*`). Plan 3.5 changes the set.
- **Q18. The value of `accounts.spendableNote` changes in the seven catalogs.**
- **Rule for every money, ranking or grouping decision:** a core function, tested, that both apps call. No app
  copies the groups, the archive list, the goal status counts or the line geometry.

## Decisions made while writing this plan

- **The parent and its pockets are one «bank account» in the detail.** The 8-month line of an account sums the
  account and every pocket that it ever held, open or closed (`bankBalanceSeries`). Thus the last point equals
  the bank balance in the hero, and a closed goal does not make a dip in the past. For the same reason a move
  between an account and its own pockets is not an «Entrata» or an «Uscita» of that account.
- **`closedGoalSummary` reads the ledger only.** Closing brings the pocket to zero (§5.14), so the transfers on the
  close day tell how it ended. A top-up of a deficit on that day is not saved money. A «Accantona» on the close
  day reduces `returned` by its amount: the money came from the same account on the same day.
- **`archiveList` takes `dayOf: (iso) => LocalDate`.** The web turns an instant into a day in the user's time
  zone (`todayFor`), the phone in the device's zone (`todayLocal`). Core stays free of time zones.
- **«Annulla» after a goal restore is refused when the goal is not empty any more** (`canUndoGoalRestore`). An
  archived pocket always holds zero (§5.14).
- **«Annulla» after an account restore archives the account again with a new `archivedAt`.** The date «archiviato
  il» then reads today. Only the goal restore needs a snapshot, because it rewrites the goal's dates.
- **The axis labels of the line are whole units** (`formatMajor`), as on the other charts. The mockup writes
  «4,6k»; no format of `@saldo/i18n` does that, and 46 px hold «12 400».
- **The archive confirm body names «Archivio»**, not «Conti archiviati»: the row of Conti that opens it reads
  «Archivio».

**Gates:** Run each gate without the `rtk` filter (`rtk proxy …`). Use Node 22
(`eval "$(fnm env)" && fnm use 22`). Run one core test file with
`rtk proxy pnpm --filter @saldo/core test <name>`.

**Commits:** commit with a pathspec (`git commit -m "…" -- <paths>`). Never use `git add -A`, `git commit -a`,
`git stash`, `git reset` or `git checkout`.

---

## File structure

| Path | Change |
| --- | --- |
| `packages/core/src/accounts.ts` | Modify: `netWorth` counts archived accounts; add `SAVINGS_TYPES`, `accountGroups`, `creditCardBox`. |
| `packages/core/src/accounts.test.ts` | Modify: tests of the totals, the groups and the card box. |
| `packages/core/src/assistant/tools/listAccounts.ts` | Modify: the description of `netWorth`. |
| `packages/core/src/assistant/tools/listAccounts.test.ts` | Create: the net worth of the MCP tool. |
| `packages/core/src/pockets.ts` | Modify: add `bankAccountIds`. |
| `packages/core/src/accountSeries.ts` | Modify: add `monthEndDates`, `netWorthSeries`, `bankBalanceSeries`, `accountPeriodFlows`, `lastMovementDate`. |
| `packages/core/src/accountSeries.test.ts` | Modify: their tests. |
| `packages/core/src/goalPlans.ts` | Modify: add `closedGoalSummary`, `goalRestoreSnapshot`, `canUndoGoalRestore`. |
| `packages/core/src/goalPlans.test.ts` | Modify: their tests. |
| `packages/core/src/views/accountViews.ts` | Create: `accountsOverview`, `accountDetailView`, `archiveList`, `archiveCount`. |
| `packages/core/src/views/accountViews.test.ts` | Create. |
| `packages/core/src/index.ts` | Modify: export `./views/accountViews`. |
| `packages/ui/src/charts/balanceLine.ts` | Create: `balanceLineGeometry`. |
| `packages/ui/src/charts/balanceLine.test.ts` | Create. |
| `packages/ui/src/charts/index.ts` | Modify: export `./balanceLine`. |
| `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts` | Modify: new keys in `accounts` and `goals`; the new value of `accounts.spendableNote`. |
| `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md` | Modify: §4.1, §5.3, §5.14, §6.5, §6.10, §6.35, §17.1.7. |
| `docs/redesign.md` | Modify: the Expo path of 3.4. |

---

### Task 1: Archived accounts count in the net worth

**Files:**
- Modify: `packages/core/src/accounts.ts:50-77`, `packages/core/src/accounts.test.ts`
- Modify: `packages/core/src/assistant/tools/listAccounts.ts:51`
- Create: `packages/core/src/assistant/tools/listAccounts.test.ts`

- [x] **Step 1: Write the failing tests**

Add `netWorth` and `spendableTotal` to the import of `./accounts` in `accounts.test.ts`, then add this block
after the `accountBalances` block:

```ts
describe('totals', () => {
  const balances = accountBalances(ACCOUNTS, aprilTransactions(), TODAY);

  it('counts an archived account in the net worth, not in the spendable total (redesign 3.4)', () => {
    // Checking 603 000 + savings 1 050 000 + card −18 240 + the archived cash account 20 000.
    expect(netWorth(ACCOUNTS, balances)).toBe(1654760);
    // Only the checking account: the archived cash account is spendable, but archived.
    expect(spendableTotal(ACCOUNTS, balances)).toBe(603000);
  });
});
```

```ts
// packages/core/src/assistant/tools/listAccounts.test.ts
import { describe, expect, it } from 'vitest';
import { accountBalances } from '../../accounts';
import { CONTEXT, fixtureData } from '../__fixtures__/userData';
import { listAccountsTool } from './listAccounts';

describe('list_accounts', () => {
  it('counts the archived account in netWorth, and not in spendable (redesign 3.4)', () => {
    const data = fixtureData();
    const withArchived = listAccountsTool.run(data, CONTEXT, { includeArchived: false });
    const liveOnly = listAccountsTool.run(
      { ...data, accounts: data.accounts.filter((account) => account.id !== 'a-old') },
      CONTEXT,
      { includeArchived: false },
    );
    const archived = accountBalances(data.accounts, data.transactions, CONTEXT.today).get('a-old');
    expect(withArchived.netWorth.minor - liveOnly.netWorth.minor).toBe(archived);
    expect(withArchived.spendable.minor).toBe(liveOnly.spendable.minor);
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test accounts listAccounts`
Expected: FAIL. `netWorth` gives 1634760, and the tool difference is 0.

- [x] **Step 3: Change the rule**

Replace `sumBalances`, `spendableTotal` and `netWorth` in `packages/core/src/accounts.ts`:

```ts
function sumBalances(
  accounts: readonly AccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
  include: (account: AccountRef) => boolean,
): MinorUnits {
  let total = 0;
  for (const account of accounts) {
    if (!include(account)) continue;
    total += balances.get(account.id) ?? 0;
  }
  return total;
}

/** "Totale spendibile": live (non-archived) accounts flagged `includeInSpendable`. */
export function spendableTotal(
  accounts: readonly AccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
): MinorUnits {
  return sumBalances(
    accounts,
    balances,
    (account) => account.archivedAt === null && account.includeInSpendable,
  );
}

/**
 * "Patrimonio complessivo": every account, archived ones included (redesign 3.4, §5.3). An archived account
 * leaves the lists, not the money the user owns. An archived pocket always holds zero (§5.14), so a closed goal
 * adds nothing.
 */
export function netWorth(
  accounts: readonly AccountRef[],
  balances: ReadonlyMap<string, MinorUnits>,
): MinorUnits {
  return sumBalances(accounts, balances, () => true);
}
```

In `packages/core/src/assistant/tools/listAccounts.ts`, change the sentence of the description from
«`netWorth` is every open account;» to «`netWorth` is every account, archived ones included;».

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test`
Expected: PASS, the whole package. `recap.test.ts` has no archived account, so `netWorthChange` does not move.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): archived accounts count in the net worth" -- packages/core/src/accounts.ts packages/core/src/accounts.test.ts packages/core/src/assistant/tools/listAccounts.ts packages/core/src/assistant/tools/listAccounts.test.ts
```

A new file is not tracked yet: run `git add packages/core/src/assistant/tools/listAccounts.test.ts` before this
commit. `git add` with a path is allowed; `git add -A` is not.

---

### Task 2: The groups of Conti and the credit card box

**Files:**
- Modify: `packages/core/src/accounts.ts`, `packages/core/src/accounts.test.ts`

- [x] **Step 1: Write the failing tests**

Add `accountGroups` and `creditCardBox` to the import of `./accounts`. Add these blocks at the end of
`accounts.test.ts`. They use `CARD`, `spend` and `pay`, which the file defines above `creditStatementDue`.

```ts
describe('accountGroups', () => {
  const ref = (
    id: string,
    type: AccountRef['type'],
    includeInSpendable: boolean,
    archivedAt: string | null = null,
  ): AccountRef => ({
    id,
    type,
    openingBalance: 0,
    includeInSpendable,
    archivedAt,
    creditCloseDay: null,
    creditChargeDay: null,
  });
  const ids = (rows: readonly AccountRef[]) => rows.map((row) => row.id);

  it('lists the spendable accounts first, then the others; savings and investments apart', () => {
    const groups = accountGroups([
      ref('card', 'credit_card', false),
      ref('main', 'checking', true),
      ref('save', 'savings', false),
      ref('etf', 'investment', false),
      ref('cash', 'cash', true),
      ref('goal', 'pocket', false),
      ref('old', 'cash', true, '2026-01-31T12:00:00.000Z'),
    ]);
    // A pocket is a goal (its own group), an archived account is in «Archivio».
    expect(ids(groups.spending)).toEqual(['main', 'cash', 'card']);
    expect(ids(groups.savings)).toEqual(['save', 'etf']);
  });
});

describe('creditCardBox', () => {
  const card = { ...CARD, creditPaymentAccountId: 'acc-checking' };

  it('gathers the cycle, the next charge, the statement due and «Salda carta»', () => {
    const txs = [spend('2026-04-10', 30000), spend('2026-04-22', 5000)];
    expect(creditCardBox(card, ACCOUNTS, txs, '2026-04-25')).toEqual({
      accrued: 5000,
      accruedSince: '2026-04-21',
      nextCharge: '2026-05-05',
      due: { amount: 30000, date: '2026-05-05' },
      paid: false,
      paymentAccountId: 'acc-checking',
      settlement: {
        fromAccountId: 'acc-checking',
        toAccountId: 'acc-card',
        statementAmount: 30000,
        balanceAmount: 35000,
        amount: 30000,
        date: '2026-05-05',
        statementDate: '2026-04-20',
      },
    });
  });

  it('says «Saldato» once the statement is paid, and offers nothing to settle at zero', () => {
    const txs = [spend('2026-04-10', 30000), pay('2026-04-22', 30000)];
    expect(creditCardBox(card, ACCOUNTS, txs, '2026-04-25')).toMatchObject({
      accrued: 0,
      due: null,
      paid: true,
      settlement: null,
    });
  });

  it('offers nothing to settle on an archived card', () => {
    const archived = { ...card, archivedAt: '2026-04-24T10:00:00.000Z' };
    const txs = [spend('2026-04-10', 30000)];
    expect(creditCardBox(archived, ACCOUNTS, txs, '2026-04-25').settlement).toBeNull();
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test accounts`
Expected: FAIL, `accountGroups is not a function`.

- [x] **Step 3: Write the rules**

Add to `packages/core/src/accounts.ts`. Import `addDays` from `./dates` (extend the existing import) and
`isPocket` from `./pockets`.

```ts
/** The account types of «Risparmi e investimenti» (§6.5). Every other live account is «Da spendere». */
export const SAVINGS_TYPES: readonly Account['type'][] = ['savings', 'investment'];

export interface AccountGroups<T> {
  /** «Da spendere»: the spendable accounts first, then the other ones, each in the given order. */
  spending: T[];
  /** «Risparmi e investimenti». */
  savings: T[];
}

/**
 * The two account lists of Conti (§6.5, redesign 3.4). A pocket is a goal and goes to «Obiettivi»; an archived
 * account goes to «Archivio». Both apps call this: the order is a product decision, not a screen detail.
 */
export function accountGroups<T extends Pick<Account, 'type' | 'includeInSpendable' | 'archivedAt'>>(
  accounts: readonly T[],
): AccountGroups<T> {
  const live = accounts.filter((account) => account.archivedAt === null && !isPocket(account));
  const saving = (account: T) => SAVINGS_TYPES.includes(account.type);
  return {
    spending: [
      ...live.filter((account) => !saving(account) && account.includeInSpendable),
      ...live.filter((account) => !saving(account) && !account.includeInSpendable),
    ],
    savings: live.filter(saving),
  };
}

/** The credit card box of an account detail (§6.10, redesign 3.4). */
export interface CreditCardBox {
  /** «Maturato nel ciclo»: card expenses since the last close. Null without a close day. */
  accrued: MinorUnits | null;
  /** «dal {date}»: the day after the last close. Null without a close day. */
  accruedSince: LocalDate | null;
  /** «Prossimo addebito»: the next charge day after today. Null without a charge day. */
  nextCharge: LocalDate | null;
  /** What the closed statement still owes, and its charge date. Null when nothing is due. */
  due: { amount: MinorUnits; date: LocalDate } | null;
  /** «Saldato»: the last statement had something to pay, and it is paid. */
  paid: boolean;
  /** The live account that pays the card: «su {account}». Null when it has none. */
  paymentAccountId: string | null;
  /** «Salda carta»: the transfer to propose. Null when the card owes nothing or is archived. */
  settlement: CreditSettlementDraft | null;
}

/**
 * Everything the card box shows, from the rules that exist (§5.3). `txs` holds the rows after today too: a
 * payment already scheduled for the charge day settles the statement.
 */
export function creditCardBox(
  card: AccountRef & Pick<Account, 'creditPaymentAccountId'>,
  accounts: readonly Pick<AccountRef, 'id' | 'type' | 'archivedAt'>[],
  txs: readonly LedgerTx[],
  today: LocalDate,
): CreditCardBox {
  const statement = creditStatementDue(card, txs, today);
  const draft = creditSettlementDraft(card, accounts, txs, today);
  const close = card.creditCloseDay;
  return {
    accrued: close === null ? null : creditStatementAccrued(card.id, close, txs, today),
    accruedSince: close === null ? null : addDays(cycleContaining(today, close).start, 1),
    nextCharge:
      card.creditChargeDay === null ? null : nextCreditChargeDate(card.creditChargeDay, today),
    due:
      statement !== null && statement.due > 0 && statement.chargeDate !== null
        ? { amount: statement.due, date: statement.chargeDate }
        : null,
    paid: statement !== null && statement.statement > 0 && statement.due === 0,
    paymentAccountId: draft.fromAccountId,
    settlement: card.archivedAt === null && draft.balanceAmount > 0 ? draft : null,
  };
}
```

Put `creditCardBox` after `creditSettlementDraft`: it uses `CreditSettlementDraft`. If `pockets.ts` imports from
`accounts.ts` one day, move `isPocket` to a check on `account.type === 'pocket'` to avoid a cycle; today it
does not.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test accounts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): the account groups of Conti and the credit card box" -- packages/core/src/accounts.ts packages/core/src/accounts.test.ts
```

---

### Task 3: The 8-month lines and the account's own flows

**Files:**
- Modify: `packages/core/src/pockets.ts`, `packages/core/src/accountSeries.ts`,
  `packages/core/src/accountSeries.test.ts`

- [x] **Step 1: Write the failing tests**

Add to `packages/core/src/accountSeries.test.ts` (keep its own `tx` helper; it defaults to `accountId: 'acc-1'`,
so every row below names its account). Extend the import of `./accountSeries` with `accountPeriodFlows`,
`bankBalanceSeries`, `lastMovementDate`, `monthEndDates` and `netWorthSeries`, and import `accountBalances` and `netWorth` from
`./accounts`.

```ts
const base = {
  includeInSpendable: true,
  archivedAt: null,
  creditCloseDay: null,
  creditChargeDay: null,
  parentAccountId: null,
} as const;
/** A checking account with an open goal, a closed goal, a savings account and an archived cash account. */
const ACCOUNTS = [
  { ...base, id: 'main', type: 'checking' as const, openingBalance: 100000 },
  { ...base, id: 'goal', type: 'pocket' as const, openingBalance: 0, includeInSpendable: false, parentAccountId: 'main' },
  {
    ...base,
    id: 'closed',
    type: 'pocket' as const,
    openingBalance: 0,
    includeInSpendable: false,
    parentAccountId: 'main',
    archivedAt: '2026-03-15T10:00:00.000Z',
  },
  { ...base, id: 'save', type: 'savings' as const, openingBalance: 0, includeInSpendable: false },
  { ...base, id: 'old', type: 'cash' as const, openingBalance: 5000, archivedAt: '2026-02-01T10:00:00.000Z' },
];
const move = (date: string, amount: number, from: string, to: string) =>
  tx({ date, amount, kind: 'transfer', categoryId: null, accountId: from, toAccountId: to });

/** Feb: −20 000 and 10 000 into the goal that closes in March. Mar: 30 000 into the open goal. Apr: +50 000. */
const HISTORY = [
  tx({ date: '2026-02-10', amount: 20000, accountId: 'main' }),
  move('2026-02-20', 10000, 'main', 'closed'),
  move('2026-03-05', 30000, 'main', 'goal'),
  move('2026-03-15', 10000, 'closed', 'main'),
  tx({ date: '2026-04-01', amount: 50000, kind: 'income', accountId: 'main' }),
];

describe('netWorthSeries', () => {
  it('sums every account, archived ones included, and ends on the net worth of today', () => {
    const series = netWorthSeries({ accounts: ACCOUNTS, txs: HISTORY, today: '2026-04-18', months: 3 });
    // Feb: main 70 000 + closed goal 10 000 + old 5 000. Moves between accounts change nothing.
    expect(series).toEqual([85000, 85000, 135000]);
    const today = netWorth(ACCOUNTS, accountBalances(ACCOUNTS, HISTORY, '2026-04-18'));
    expect(series[series.length - 1]).toBe(today);
  });
});

describe('bankBalanceSeries', () => {
  it('sums the account and every pocket it ever held, so a closed goal makes no dip', () => {
    const own = monthEndBalances({ accountId: 'main', openingBalance: 100000, txs: HISTORY, today: '2026-04-18', months: 3 });
    expect(own).toEqual([70000, 50000, 100000]);
    expect(
      bankBalanceSeries({ accounts: ACCOUNTS, accountId: 'main', txs: HISTORY, today: '2026-04-18', months: 3 }),
    ).toEqual([80000, 80000, 130000]);
  });
});

describe('accountPeriodFlows', () => {
  const APRIL = { start: '2026-03-27', end: '2026-04-26' };
  const rows = [
    tx({ date: '2026-03-20', amount: 1000, accountId: 'main' }),
    tx({ date: '2026-04-01', amount: 50000, kind: 'income', accountId: 'main' }),
    move('2026-04-02', 10000, 'main', 'goal'),
    tx({ date: '2026-04-05', amount: 3000, accountId: 'main' }),
    move('2026-04-06', 20000, 'main', 'save'),
    move('2026-04-07', 7000, 'save', 'main'),
    tx({ date: '2026-04-08', amount: 9000, accountId: 'main', excludeFromTotals: true }),
    tx({ date: '2026-04-20', amount: 4000, accountId: 'main' }),
  ];

  it('counts the transfers in and out, and not a move to its own goal (redesign 3.4)', () => {
    // In: the salary 50 000 and 7 000 back from savings. Out: 3 000 and 20 000 to savings. The excluded row,
    // the row after today and the row before the period do not count.
    expect(
      accountPeriodFlows({ accounts: ACCOUNTS, accountId: 'main', txs: rows, range: APRIL, today: '2026-04-18' }),
    ).toEqual({ income: 57000, expenses: 23000, net: 34000 });
  });

  it('gives a savings account fed by a transfer its «Entrate»', () => {
    expect(
      accountPeriodFlows({ accounts: ACCOUNTS, accountId: 'save', txs: rows, range: APRIL, today: '2026-04-18' }),
    ).toEqual({ income: 20000, expenses: 7000, net: 13000 });
  });
});

describe('lastMovementDate', () => {
  it('is the latest row in or out of the account, up to today', () => {
    const rows = [
      tx({ date: '2026-01-20', amount: 1000, accountId: 'old' }),
      move('2026-01-25', 4000, 'old', 'main'),
      tx({ date: '2026-02-03', amount: 500, accountId: 'main' }),
      tx({ date: '2026-05-01', amount: 500, accountId: 'old' }),
    ];
    expect(lastMovementDate('old', rows, '2026-04-18')).toBe('2026-01-25');
    expect(lastMovementDate('save', rows, '2026-04-18')).toBeNull();
  });
});

describe('monthEndDates', () => {
  it('gives the month ends, the current month cut at today, across a year end', () => {
    expect(monthEndDates('2026-02-10', 3)).toEqual(['2025-12-31', '2026-01-31', '2026-02-10']);
  });
});
```

The test file already imports `monthEndBalances`. Biome formats the long lines: do not wrap them by hand.

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test accountSeries`
Expected: FAIL, `netWorthSeries is not a function`.

- [x] **Step 3: Write the rules**

Add to `packages/core/src/pockets.ts`, after `bankBalance`:

```ts
/**
 * The account and every pocket it ever held, open or closed (§5.14): what its bank balance is made of over time.
 * A closed pocket holds zero today, but it held money in the past months of the 8-month line.
 */
export function bankAccountIds(accounts: readonly PocketFields[], accountId: string): string[] {
  return [
    accountId,
    ...accounts
      .filter((account) => isPocket(account) && account.parentAccountId === accountId)
      .map((account) => account.id),
  ];
}
```

Change `packages/core/src/accountSeries.ts`. Extract the month-end cut-offs of `monthEndBalances` into the exported
`monthEndDates` and use it there, then add the new rules. The apps read `monthEndDates` for the month labels of
the lines: they do not count months themselves.

```ts
import { type DateRange, isWithin } from './cycle';
import { addMonths, daysInMonth, type LocalDate, makeLocalDate, parseLocalDate } from './dates';
import type { Account } from './entities';
import type { LedgerTx } from './ledger';
import type { MinorUnits } from './money';
import { bankAccountIds } from './pockets';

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
```

`monthEndBalances` then reads:

```ts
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
```

The new rules:

```ts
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
 * «Patrimonio complessivo» at the end of each of the last `months` months (redesign 3.4): every account,
 * archived ones included, as `netWorth`. The last point is the net worth of today.
 */
export function netWorthSeries(input: {
  accounts: readonly GroupAccount[];
  txs: readonly LedgerTx[];
  today: LocalDate;
  months: number;
}): MinorUnits[] {
  return groupMonthEnds(input.accounts, input.txs, input.today, input.months);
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
  /** «Entrate»: income on the account and transfers into it. */
  income: MinorUnits;
  /** «Uscite»: expenses from the account and transfers out of it. */
  expenses: MinorUnits;
  /** `income − expenses`: «{±x} in questo periodo» on the account row. */
  net: MinorUnits;
}

/**
 * «Entrate» and «Uscite» of one account (redesign 3.4): the money in and out of it in `range`, up to `today`.
 * Transfers count: this is the account's own flow, not a total (§5.3 keeps transfers out of the totals). A row
 * with `excludeFromTotals` does not count. The account and its pockets are one bank account
 * (`bankAccountIds`), so a move between them is not a flow.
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
    if (tx.excludeFromTotals || tx.date > input.today || !isWithin(input.range, tx.date)) continue;
    const effect = groupEffect(tx, ids);
    if (effect > 0) income += effect;
    else expenses -= effect;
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
```

Notes for the implementer:

- If `pockets.ts` cannot take `PocketFields` with `openingBalance` (it does not need it), keep the parameter
  type of `bankAccountIds` as it is above: `GroupAccount` is wider, so it fits.
- If `Account['type']` makes `type: 'pocket' as const` in the test fail to match, use `satisfies` on the
  array, or type the array as `GroupAccount & AccountRef` objects. Keep the values.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test accountSeries`
Expected: PASS. The old `monthEndBalances` tests still pass.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): the 8-month lines of Conti and the flows of one account" -- packages/core/src/pockets.ts packages/core/src/accountSeries.ts packages/core/src/accountSeries.test.ts
```

---

### Task 4: How a closed goal ended, and the undo of a restore

**Files:**
- Modify: `packages/core/src/goalPlans.ts`, `packages/core/src/goalPlans.test.ts`

- [x] **Step 1: Write the failing tests**

Add to `packages/core/src/goalPlans.test.ts`. Extend the import of `./goalPlans` with `canUndoGoalRestore` and
`closedGoalSummary`, and import `type LedgerTx` from `./ledger`.

```ts
const row = (
  over: Partial<LedgerTx> & Pick<LedgerTx, 'date' | 'amount' | 'kind' | 'accountId'>,
): LedgerTx => ({
  id: `${over.date}-${over.kind}-${over.amount}-${over.accountId}`,
  toAccountId: null,
  categoryId: null,
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
  ...over,
});
const setAside = (date: string, amount: number) =>
  row({ date, amount, kind: 'transfer', accountId: 'main', toAccountId: 'g1' });
const back = (date: string, amount: number) =>
  row({ date, amount, kind: 'transfer', accountId: 'g1', toAccountId: 'main' });
const spent = (date: string, amount: number) =>
  row({ date, amount, kind: 'expense', accountId: 'g1', categoryId: 'c1' });

describe('closedGoalSummary', () => {
  it('reads a goal whose money went back to the account', () => {
    const txs = [setAside('2026-05-01', 60000), back('2026-09-30', 60000)];
    expect(closedGoalSummary('g1', txs, '2026-09-30')).toEqual({ saved: 60000, spent: 0, returned: 60000 });
  });

  it('reads a goal closed with «Registra la spesa», the expense dated before the close', () => {
    const txs = [setAside('2026-05-01', 60000), spent('2026-09-28', 60000)];
    expect(closedGoalSummary('g1', txs, '2026-09-30')).toEqual({ saved: 60000, spent: 60000, returned: 0 });
  });

  it('names both parts when a part was spent and the rest went back', () => {
    const txs = [setAside('2026-05-01', 60000), spent('2026-09-30', 45000), back('2026-09-30', 15000)];
    expect(closedGoalSummary('g1', txs, '2026-09-30')).toEqual({ saved: 60000, spent: 45000, returned: 15000 });
  });

  it('does not count the top-up of a deficit as saved money', () => {
    const txs = [setAside('2026-05-01', 60000), spent('2026-09-30', 70000), setAside('2026-09-30', 10000)];
    expect(closedGoalSummary('g1', txs, '2026-09-30')).toEqual({ saved: 60000, spent: 70000, returned: 0 });
  });
});

describe('canUndoGoalRestore', () => {
  const restored = pocket('g1', 'main');

  it('lets «Annulla» close a restored goal again while it is empty', () => {
    expect(canUndoGoalRestore(restored, [], '2026-09-30')).toBe(true);
  });

  it('refuses once money is in it, or when it is closed already', () => {
    expect(canUndoGoalRestore(restored, [setAside('2026-09-30', 100)], '2026-09-30')).toBe(false);
    const closed = pocket('g1', 'main', { archivedAt: '2026-09-30T10:00:00.000Z' });
    expect(canUndoGoalRestore(closed, [], '2026-09-30')).toBe(false);
  });
});
```

- [x] **Step 2: Run the tests and make sure that they fail**

Run: `rtk proxy pnpm --filter @saldo/core test goalPlans`
Expected: FAIL, `closedGoalSummary is not a function`.

- [x] **Step 3: Write the rules**

Add to `packages/core/src/goalPlans.ts`. Import `accountEffect` from `./accountSeries`, `type LedgerTx` from
`./ledger` and `type MinorUnits` from `./money`.

```ts
/** How a closed goal ended (redesign 3.4, «Archivio»). */
export interface ClosedGoalSummary {
  /** What the goal held when it closed: «{saved} di {target}». */
  saved: MinorUnits;
  /** The expenses out of the pocket: «{x} spesi», «Li hai spesi». */
  spent: MinorUnits;
  /** What the close moved back to the account: «{x} tornati liberi». */
  returned: MinorUnits;
}

/**
 * Reads the end of a closed goal from the ledger. Closing brings the pocket to exactly zero (§5.14): what is left
 * goes back to the parent, a deficit is topped up from it, on the close day. Thus
 * `saved = spent + transfers out on closedOn − transfers in on closedOn`. An expense recorded with «Registra la
 * spesa» can be dated before the close day; every expense out of the pocket counts as spent.
 */
export function closedGoalSummary(
  pocketId: string,
  txs: readonly LedgerTx[],
  closedOn: LocalDate,
): ClosedGoalSummary {
  let spent = 0;
  let out = 0;
  let into = 0;
  for (const tx of txs) {
    if (tx.date > closedOn) continue;
    if (tx.kind === 'expense' && tx.accountId === pocketId) spent += tx.amount;
    if (tx.kind !== 'transfer' || tx.date !== closedOn) continue;
    if (tx.accountId === pocketId) out += tx.amount;
    if (tx.toAccountId === pocketId) into += tx.amount;
  }
  return { saved: Math.max(0, spent + out - into), spent, returned: Math.max(0, out - into) };
}

/** The fields that a restore rewrites (`restoreGoalFields`): «Annulla» writes them back. */
export interface GoalRestoreSnapshot {
  archivedAt: string | null;
  goalStartDate: LocalDate | null;
  goalDeadline: LocalDate | null;
}

export function goalRestoreSnapshot(
  pocket: Pick<Account, 'archivedAt' | 'goalStartDate' | 'goalDeadline'>,
): GoalRestoreSnapshot {
  return {
    archivedAt: pocket.archivedAt,
    goalStartDate: pocket.goalStartDate ?? null,
    goalDeadline: pocket.goalDeadline ?? null,
  };
}

/**
 * «Annulla» after a goal restore closes it again only while it is open and empty: an archived pocket always holds
 * zero (§5.14), so archiving never hides money from the totals.
 */
export function canUndoGoalRestore(
  pocket: Pick<Account, 'id' | 'type' | 'archivedAt' | 'openingBalance'>,
  txs: readonly LedgerTx[],
  today: LocalDate,
): boolean {
  if (pocket.type !== 'pocket' || pocket.archivedAt !== null) return false;
  let balance = pocket.openingBalance;
  for (const tx of txs) {
    if (tx.date <= today) balance += accountEffect(tx, pocket.id);
  }
  return balance === 0;
}
```

`accountSeries.ts` imports `pockets.ts` only, so `goalPlans.ts` can import it without a cycle.

- [x] **Step 4: Run the tests and make sure that they pass**

Run: `rtk proxy pnpm --filter @saldo/core test goalPlans`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git commit -m "feat(core): how a closed goal ended, and the undo of a goal restore" -- packages/core/src/goalPlans.ts packages/core/src/goalPlans.test.ts
```

---

### Task 5: The views of Conti and «Archivio»

**Files:**
- Create: `packages/core/src/views/accountViews.ts`, `packages/core/src/views/accountViews.test.ts`
- Modify: `packages/core/src/index.ts`

These three functions are what the web router (3.4b) and the phone hooks (3.4c) call. They hold no rule of their
own except the order of «Archivio» (newest first) and its count: the test covers those, and the composition.

- [x] **Step 1: Write the failing test**

```ts
// packages/core/src/views/accountViews.test.ts
import { describe, expect, it } from 'vitest';
import { type Account, accountSchema } from '../entities';
import type { LedgerTx } from '../ledger';
import { accountsOverview, archiveList } from './accountViews';

const STAMPS = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
};

const account = (patch: Record<string, unknown>): Account =>
  accountSchema.parse({
    ...STAMPS,
    name: 'Conto',
    type: 'checking',
    institution: null,
    openingBalance: 0,
    includeInSpendable: true,
    colorIndex: 0,
    icon: 'landmark',
    creditCloseDay: null,
    creditChargeDay: null,
    creditPaymentAccountId: null,
    archivedAt: null,
    sortOrder: 0,
    ...patch,
  });

const goal = (id: string, parent: string, patch: Record<string, unknown> = {}): Account =>
  account({
    id,
    name: id,
    type: 'pocket',
    includeInSpendable: false,
    parentAccountId: parent,
    goalTarget: 100000,
    goalStartDate: '2026-04-01',
    ...patch,
  });

const ACCOUNTS: Account[] = [
  account({ id: 'main', name: 'Conto principale', openingBalance: 100000 }),
  account({ id: 'old', name: 'Contanti', type: 'cash', openingBalance: 30000, archivedAt: '2026-08-01T10:00:00.000Z' }),
  goal('house', 'main', { goalStartDate: '2026-10-01' }),
  goal('trip', 'main', { archivedAt: '2026-09-30T08:00:00.000Z' }),
  goal('car', 'old', { goalTarget: 50000, archivedAt: '2026-07-01T09:00:00.000Z' }),
];

const row = (over: Partial<LedgerTx> & Pick<LedgerTx, 'date' | 'amount' | 'accountId'>): LedgerTx => ({
  id: `${over.date}-${over.amount}-${over.accountId}`,
  kind: 'expense',
  toAccountId: null,
  categoryId: 'c1',
  tagIds: [],
  excludeFromTotals: false,
  recurrenceId: null,
  description: '',
  ...over,
});
const move = (date: string, amount: number, from: string, to: string) =>
  row({ date, amount, kind: 'transfer', categoryId: null, accountId: from, toAccountId: to });

const TXS: LedgerTx[] = [
  move('2026-05-01', 60000, 'main', 'trip'),
  move('2026-06-01', 20000, 'old', 'car'),
  row({ date: '2026-07-01', amount: 20000, accountId: 'car' }),
  row({ date: '2026-07-15', amount: 1000, accountId: 'old' }),
  move('2026-09-30', 60000, 'trip', 'main'),
  move('2026-10-01', 10000, 'main', 'house'),
  row({ date: '2026-10-02', amount: 5000, kind: 'income', accountId: 'main' }),
];
const TODAY = '2026-10-05';
const dayOf = (iso: string) => iso.slice(0, 10);

describe('archiveList', () => {
  it('lists the archived accounts and the closed goals, newest first, with how each goal ended', () => {
    const list = archiveList({ accounts: ACCOUNTS, txs: TXS, today: TODAY, dayOf });
    expect(list.count).toBe(3);
    expect(list.accounts.map((item) => [item.account.id, item.archivedOn, item.balance, item.lastMovement])).toEqual([
      ['old', '2026-08-01', 9000, '2026-07-15'],
    ]);
    expect(
      list.goals.map((item) => [item.account.id, item.closedOn, item.summary, item.ratio, item.canRestore]),
    ).toEqual([
      ['trip', '2026-09-30', { saved: 60000, spent: 0, returned: 60000 }, 0.6, true],
      // Its account is archived: «Ripristina» waits until the account is back.
      ['car', '2026-07-01', { saved: 20000, spent: 20000, returned: 0 }, 0.4, false],
    ]);
  });
});

describe('accountsOverview', () => {
  it('builds Conti: totals with the archived account, the groups, the goals and the archive count', () => {
    const overview = accountsOverview({ accounts: ACCOUNTS, txs: TXS, today: TODAY, def: { kind: 'month', startDay: 1 } });
    // main 95 000 + house 10 000 + old 9 000.
    expect(overview.netWorth).toBe(114000);
    expect(overview.spendable).toBe(95000);
    expect(overview.trend.points[overview.trend.points.length - 1]).toBe(114000);
    expect(overview.spending.map((item) => [item.account.id, item.balance, item.free, item.goalCount, item.periodNet])).toEqual([
      // The bank balance holds the open goal; the move into it is not a flow; the October salary is.
      ['main', 105000, 95000, 1, 5000],
    ]);
    expect(overview.savings).toEqual([]);
    expect(overview.goals.map((view) => view.account.id)).toEqual(['house']);
    expect(overview.archiveCount).toBe(3);
  });
});
```

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/core test accountViews`
Expected: FAIL, `Cannot find module './accountViews'`.

- [x] **Step 3: Write the views**

```ts
// packages/core/src/views/accountViews.ts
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
import { type ClosedGoalSummary, canRestoreGoal, closedGoalSummary } from '../goalPlans';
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
  const period = periodContaining(def, today);
  return {
    account,
    archived: account.archivedAt !== null,
    balance,
    free: balances.get(account.id) ?? 0,
    due: account.type === 'credit_card' && balance < 0 ? creditCardDue(balance) : null,
    goals: pocketsOf(accounts, account.id).map((pocket) => ({
      account: pocket,
      saved: balances.get(pocket.id) ?? 0,
    })),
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
 * `archivedAt` instant into the user's day: the web reads the user's time zone, the phone the device's.
 */
export function archiveList(input: {
  accounts: readonly Account[];
  txs: readonly LedgerTx[];
  today: LocalDate;
  dayOf: (iso: string) => LocalDate;
}): ArchiveList {
  const { accounts, txs, today, dayOf } = input;
  const balances = accountBalances(accounts, txs, today);
  const archived = accounts
    .flatMap((account) => (account.archivedAt === null ? [] : [{ account, at: account.archivedAt }]))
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
        const summary = closedGoalSummary(account.id, txs, closedOn);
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
```

Add the export to `packages/core/src/index.ts`, in alphabetical order (after `./views/accountForm`):

```ts
export * from './views/accountViews';
```

Notes for the implementer:

- The test fixture: the `house` goal has `goalStartDate: '2026-10-01'` and no deadline, so `goalProgress` gives
  `open`. If `accountSchema.parse` refuses a field, follow the schema and keep the values of the test.
- `goalViews` takes `Account[]`. If its parameter is a mutable array type, pass `[...accounts]`.

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/core test accountViews`, then `rtk proxy pnpm --filter @saldo/core test`
Expected: PASS. If an expected value differs, work out from the rule in the doc comment which side is wrong
before you change either. Write the reason in the commit message.

- [x] **Step 5: Commit**

```bash
git add packages/core/src/views/accountViews.ts packages/core/src/views/accountViews.test.ts
git commit -m "feat(core): the views of Conti, of an account detail and of «Archivio»" -- packages/core/src/views/accountViews.ts packages/core/src/views/accountViews.test.ts packages/core/src/index.ts
```

---

### Task 6: The geometry of the 8-month line

**Files:**
- Create: `packages/ui/src/charts/balanceLine.ts`, `packages/ui/src/charts/balanceLine.test.ts`
- Modify: `packages/ui/src/charts/index.ts`

The web and the phone draw the same line (mockup `lineChart`, `conti.js` 54–62): a left gutter for the axis
labels, a scale padded by 15 %, about three round gridlines, a point for each month and a hit band for each
month. The apps draw the SVG and the labels; this file gives the numbers.

- [x] **Step 1: Write the failing test**

```ts
// packages/ui/src/charts/balanceLine.test.ts
import { describe, expect, it } from 'vitest';
import { balanceLineGeometry } from './balanceLine';

describe('balanceLineGeometry', () => {
  it('pads the scale, puts round gridlines in it, and spreads the months over the plot', () => {
    const line = balanceLineGeometry({ series: [100000, 120000, 110000], width: 200, height: 100, gutter: 40 });
    expect(line.plot).toEqual({ left: 40, right: 192, top: 10, bottom: 78 });
    expect([line.min, line.max]).toEqual([97000, 123000]);
    expect(line.ticks.map((tick) => tick.value)).toEqual([100000, 110000, 120000]);
    expect(line.ticks[1]?.y).toBeCloseTo(44);
    expect(line.points.map((point) => point.x)).toEqual([40, 116, 192]);
    expect(line.points[0]?.y).toBeCloseTo(70.154, 2);
    expect(line.line).toBe('M40.0 70.2L116.0 17.8L192.0 44.0');
    expect(line.area).toBe('M40.0 70.2L116.0 17.8L192.0 44.0L192.0 78.0L40.0 78.0Z');
    expect(line.bands).toEqual([
      { x: 2, width: 76 },
      { x: 78, width: 76 },
      { x: 154, width: 76 },
    ]);
  });

  it('keeps zero as the floor of a positive line, and goes below zero for a negative one', () => {
    expect(balanceLineGeometry({ series: [0, 1000], width: 200, height: 100 }).min).toBe(0);
    const owed = balanceLineGeometry({ series: [-5000, -2000], width: 200, height: 100 });
    expect([owed.min, owed.max]).toEqual([-5450, -1550]);
    expect(owed.ticks.map((tick) => tick.value)).toEqual([-4000, -2000]);
  });

  it('gives a flat line and an empty series a usable scale', () => {
    expect(balanceLineGeometry({ series: [5000, 5000], width: 200, height: 100 })).toMatchObject({ min: 4500, max: 5500 });
    expect(balanceLineGeometry({ series: [0, 0], width: 200, height: 100 })).toMatchObject({ min: 0, max: 1000 });
    expect(balanceLineGeometry({ series: [], width: 200, height: 100 })).toMatchObject({ points: [], line: '', bands: [] });
  });
});
```

- [x] **Step 2: Run the test and make sure that it fails**

Run: `rtk proxy pnpm --filter @saldo/ui test balanceLine`
Expected: FAIL, `Cannot find module './balanceLine'`.

- [x] **Step 3: Write the geometry**

```ts
// packages/ui/src/charts/balanceLine.ts
import type { Point } from './polyline';

/** The room around the plot of the 8-month line (mockup `conti.js` `lineChart`). */
export const BALANCE_LINE_PADDING = { right: 8, top: 10, bottom: 22 } as const;
/** The left gutter that holds the axis labels. */
export const BALANCE_LINE_GUTTER = 46;

export interface BalanceLineGeometry {
  plot: { left: number; right: number; top: number; bottom: number };
  /** The scale: `min` is on `plot.bottom`, `max` on `plot.top`. */
  min: number;
  max: number;
  /** About three round values inside the scale, with their y. The apps write the labels. */
  ticks: { value: number; y: number }[];
  /** One point for each month, the oldest first. */
  points: Point[];
  /** SVG path `d` of the line. */
  line: string;
  /** SVG path `d` of the area under the line, closed on `plot.bottom`. */
  area: string;
  /** The hover or tap target of each month: a band centred on its point, as high as the chart. */
  bands: { x: number; width: number }[];
}

/**
 * The 8-month line of Conti (redesign 3.4): the net worth on the phone, «Ultimi 8 mesi» in a detail. The scale is
 * padded by 15 % of the range (10 % of the value for a flat line). Zero is the floor of a line that never goes
 * below it; a negative line (a card in debt) keeps its own floor.
 */
export function balanceLineGeometry(input: {
  series: readonly number[];
  width: number;
  height: number;
  gutter?: number;
}): BalanceLineGeometry {
  const { series, width, height } = input;
  const plot = {
    left: input.gutter ?? BALANCE_LINE_GUTTER,
    right: width - BALANCE_LINE_PADDING.right,
    top: BALANCE_LINE_PADDING.top,
    bottom: height - BALANCE_LINE_PADDING.bottom,
  };
  if (series.length === 0) {
    return { plot, min: 0, max: 0, ticks: [], points: [], line: '', area: '', bands: [] };
  }
  const low = Math.min(...series);
  const high = Math.max(...series);
  const pad = (high - low) * 0.15 || Math.abs(high) * 0.1 || 1000;
  const min = low < 0 ? low - pad : Math.max(0, low - pad);
  const max = high + pad;
  const y = (value: number) =>
    plot.top + (1 - (value - min) / (max - min)) * (plot.bottom - plot.top);
  const inner = plot.right - plot.left;
  const step = series.length === 1 ? inner : inner / (series.length - 1);
  const x = (index: number) =>
    series.length === 1 ? plot.left + inner / 2 : plot.left + index * step;
  const points = series.map((value, index) => ({ x: x(index), y: y(value) }));

  const raw = (max - min) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const tickStep =
    [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= raw) ??
    10 * magnitude;
  const ticks: { value: number; y: number }[] = [];
  for (let value = Math.ceil(min / tickStep) * tickStep; value <= max; value += tickStep) {
    ticks.push({ value, y: y(value) });
  }

  const at = (point: Point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${at(point)}`).join('');
  const first = points[0];
  const last = points[points.length - 1];
  const bottom = plot.bottom.toFixed(1);
  const area =
    first === undefined || last === undefined
      ? ''
      : `${line}L${last.x.toFixed(1)} ${bottom}L${first.x.toFixed(1)} ${bottom}Z`;
  const bands = points.map((point) => ({ x: point.x - step / 2, width: step }));
  return { plot, min, max, ticks, points, line, area, bands };
}
```

Add to `packages/ui/src/charts/index.ts`, in alphabetical order (first line):

```ts
export * from './balanceLine';
```

- [x] **Step 4: Run the test and make sure that it passes**

Run: `rtk proxy pnpm --filter @saldo/ui test`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/ui/src/charts/balanceLine.ts packages/ui/src/charts/balanceLine.test.ts
git commit -m "feat(ui): the geometry of the 8-month line of Conti" -- packages/ui/src/charts/balanceLine.ts packages/ui/src/charts/balanceLine.test.ts packages/ui/src/charts/index.ts
```

---

### Task 7: Strings

**Files:**
- Modify: `packages/i18n/src/locales/{it,en,fr,de,es,pt,sv}.ts`

- [x] **Step 1: Know the keys that exist**

Do not add a key for a text that the catalogs already have. Plans 3.4b and 3.4c use these existing keys:

| Use | Existing key |
| --- | --- |
| «Conti», «Nuovo conto», «Modifica conto» | `accounts.title`, `accounts.newAccount`, `accounts.editAccount` |
| «Patrimonio complessivo», «Totale spendibile» | `accounts.netWorth`, `accounts.spendable` |
| «Da spendere», «{n} conti», «Risparmi e investimenti», «fuori dal totale spendibile» | `accounts.spending`, `accounts.count_*`, `accounts.savings`, `accounts.outsideSpendable` |
| «Saldo attuale», «Da rimborsare», «{x} in questo periodo» | `accounts.balance`, `accounts.toRepay`, `accounts.periodDelta` |
| Card box | `accounts.accruedInCycle`, `accounts.nextCharge`, `accounts.statementShort`, `accounts.paidShort`, `accounts.settleCard`, `accounts.settleDescription`, `accounts.settleStatement`, `accounts.settleBalance`, `accounts.creditNote` |
| «Ultimi 8 mesi», «Ultime transazioni» | `accounts.monthsDelta`, `accounts.lastTransactions` |
| Archive | `accounts.archive`, `accounts.archived`, `accounts.archivedBadge`, `accounts.archivedNote`, `accounts.archivedToast`, `accounts.restored`, `common.archive`, `common.cancel`, `common.undo`, `common.restore` |
| «Che conto vuoi aggiungere?» and the six tiles | `accounts.whichType`, `accounts.whichTypeBody`, `accountTypes.*`, `accounts.typeHint.*` |
| «Entrate», «Uscite» (figure cards, as Statistics) | `stats.income`, `stats.expenses` |
| «Nuova transazione», «Nessuna transazione», «Tutte le transazioni» | `transactions.newTransaction`, `transactions.empty`, `home.allTransactions` |
| «Trasferimento» (a transfer row) | `kinds.transfer` |
| Goals | `goals.title`, `goals.newGoal`, `goals.behind_*`, `goals.reached_*`, `goals.expired_*`, `goals.savedOf`, `goals.by`, `goals.noDeadline`, `goals.statusReached`, `goals.toClose`, `goals.statusBehind`, `goals.onTime`, `goals.ofTarget`, `goals.setAside`, `goals.withdraw`, `goals.close`, `goals.movements`, `goals.noMovements`, `goals.closedSection`, `goals.parentArchived` |
| Goals empty | `goals.emptyBody`, `goals.preset*`, `goals.somethingElse`, `goals.create` |
| «{pct}%» | `targets.percent` |

- [x] **Step 2: Change the value of `accounts.spendableNote`**

| Catalog | New value |
| --- | --- |
| it | Conti marcati come disponibili, al netto di obiettivi e carta. |
| en | Accounts marked as available, minus goals and card debt. |

Translate it in `fr`, `de`, `es`, `pt` and `sv`, in the tone of the `accounts` block of each file.

- [x] **Step 3: Add the new keys**

Before you add a key, search `it.ts` for its Italian text. If another key has the same text and the same meaning,
reuse it, do not add the new key, and write the pair in «Reused keys» at the end of this file.

In the `accounts` block:

| Key | it | en |
| --- | --- | --- |
| `netWorthChange_one` | {{amount}} in {{count}} mese | {{amount}} in {{count}} month |
| `netWorthChange_other` | {{amount}} in {{count}} mesi | {{amount}} in {{count}} months |
| `trendLabel_one` | Andamento nell’ultimo mese | Trend over the last month |
| `trendLabel_other` | Andamento negli ultimi {{count}} mesi | Trend over the last {{count}} months |
| `monthEnd` | Fine {{month}} | End of {{month}} |
| `balanceShort` | Saldo | Balance |
| `vsPreviousMonth` | Sul mese prima | On the month before |
| `chargedOn` | Addebito il {{date}} su {{account}} | Charged on {{date}} to {{account}} |
| `chargedOnDay` | Addebito il {{date}} | Charged on {{date}} |
| `goalsFree_one` | {{count}} obiettivo · {{amount}} liberi | {{count}} goal · {{amount}} free |
| `goalsFree_other` | {{count}} obiettivi · {{amount}} liberi | {{count}} goals · {{amount}} free |
| `inGoals_one` | {{count}} obiettivo {{amount}} | {{count}} goal {{amount}} |
| `inGoals_other` | {{count}} obiettivi {{amount}} | {{count}} goals {{amount}} |
| `freeAmount` | Liberi {{amount}} | Free {{amount}} |
| `since` | dal {{date}} | since {{date}} |
| `chargeFrom` | su {{account}} | from {{account}} |
| `transfer` | Trasferisci | Transfer |
| `archiveTitle` | Archivio | Archive |
| `archiveCount_one` | {{count}} elemento | {{count}} item |
| `archiveCount_other` | {{count}} elementi | {{count}} items |
| `archivedRestoreNote` | Puoi ripristinarli quando vuoi. | You can restore them at any time. |
| `archivedOn` | archiviato il {{date}} | archived on {{date}} |
| `archiveEmpty` | Niente in archivio. | Nothing in the archive. |
| `balanceOn` | Saldo al {{date}} | Balance on {{date}} |
| `stillInNetWorth` | Conta ancora nel patrimonio complessivo. | It still counts in your net worth. |
| `zeroBalance` | Saldo a zero: non pesa sul patrimonio. | Zero balance: it does not change your net worth. |
| `lastMovement` | Ultimo movimento il {{date}}. | Last movement on {{date}}. |
| `restoreAccount` | Ripristina conto | Restore account |
| `archiveConfirmTitle` | Archiviare «{{name}}»? | Archive “{{name}}”? |
| `archiveConfirmBody` | Resta nel patrimonio e nelle transazioni passate; lo ritrovi in «Archivio» e puoi ripristinarlo. | It stays in your net worth and in past transactions; you find it in “Archive” and can restore it. |
| `closeGoalsFirst_one` | Chiudi prima l’obiettivo in questo conto. | Close the goal in this account first. |
| `closeGoalsFirst_other` | Chiudi prima i {{count}} obiettivi in questo conto. | Close the {{count}} goals in this account first. |

In the `goals` block:

| Key | it | en |
| --- | --- | --- |
| `inAccount` | In {{name}} | In {{name}} |
| `closedOn` | chiuso il {{date}} | closed on {{date}} |
| `closedSpent` | {{amount}} spesi | {{amount}} spent |
| `closedReturned` | {{amount}} tornati liberi | {{amount}} back as free money |
| `closedBadge` | Chiuso | Closed |
| `restore` | Ripristina obiettivo | Restore goal |
| `closedSpentSentence` | Li hai spesi: è stata registrata un’uscita di <b>{{amount}}</b>. | You spent it: an expense of <b>{{amount}}</b> was recorded. |
| `closedReturnedSentence` | I <b>{{amount}}</b> sono tornati liberi nel conto. | The <b>{{amount}}</b> went back to the account as free money. |
| `closedMixedSentence` | Hai speso <b>{{spent}}</b>; gli altri <b>{{returned}}</b> sono tornati liberi nel conto. | You spent <b>{{spent}}</b>; the other <b>{{returned}}</b> went back to the account as free money. |
| `restoreSpentNote` | Ripristinarlo non cancella l’uscita registrata: l’obiettivo riparte da zero. | Restoring it does not delete the recorded expense: the goal starts again from zero. |

That is 32 keys in `accounts` and 10 in `goals`: 42 new keys. The agent reused `txForm.balance` for `accounts.balanceShort` (see «Reused keys»), so 41 keys are new.

Translate the keys in `fr`, `de`, `es`, `pt` and `sv`, in the tone of the `accounts` and `goals` blocks of each
file. Keep `{{…}}` and `<b>…</b>` unchanged. Follow the plural suffixes and the quote style of each file (the
Italian file uses «», the English one “”).

- [x] **Step 4: Test and commit**

Run: `rtk proxy pnpm --filter @saldo/i18n test`
Expected: PASS (the parity test and the key checks).

```bash
git commit -m "feat(i18n): strings of the redesign v2 Conti and Archivio" -- packages/i18n/src/locales
```

---

### Task 8: The spec and the roadmap

**Files:**
- Modify: `docs/superpowers/specs/2026-09-10-saldo-poc-spec.md`, `docs/redesign.md`

Write each new sentence in Simplified Technical English (AGENTS.md «Writing docs»). Do not rewrite old text that
3.4 does not change.

- [x] **Step 1: §4.1, the `archivedAt` row (line 219)**

Replace the description cell with:

> Archived accounts are hidden from pickers and from Totale spendibile. They still count in Patrimonio
> complessivo (changed 2026-12-05, redesign 3.4). History stays.

- [x] **Step 2: §5.3, «Patrimonio complessivo» (line 406)**

Replace the line with:

> **Patrimonio complessivo:** Σ balances of all accounts, archived accounts included (changed 2026-12-05,
> redesign 3.4). An archived account leaves the lists, not the money that the user owns. An archived pocket
> always has a zero balance (§5.14).

Add this paragraph after the credit card bullets of §5.3:

> - **Flows of one account (redesign 3.4):** «Entrate» and «Uscite» of an account detail count the money in and
>   out of that account in the current period, up to today. Transfers count, because this is the flow of one
>   account and not a total. Rows with `excludeFromTotals` do not count. A move between an account and its own
>   pockets does not count. The rule is `accountPeriodFlows`.

- [x] **Step 3: §5.14, «The parent reads like the bank» (lines 672–675)**

Replace the two sentences that start «In Conti (§6.5) its pockets are listed indented…» and «Its detail (§6.10)
shows the bank balance too…» with:

> In Conti (§6.5) the goals are in their own group «Obiettivi» (changed 2026-12-05, redesign 3.4). The parent row
> shows the bank balance and the line «{n} obiettivi · {x} liberi». Its detail (§6.10) shows the bank balance and
> a bar that splits it into the goals and the free part.

- [x] **Step 4: §6.5 Conti, §6.10 Account detail and §6.35 Obiettivi**

In the §6.5 row, replace «an account holding pockets shows its **bank balance**, with its pockets indented under
it (ring, name, balance) and a last «liberi» line for its own balance (§5.14)» with «an account holding pockets
shows its **bank balance** and «{n} obiettivi · {x} liberi»; the goals are a group «Obiettivi» (redesign 3.4)».
Replace «a **"Conti archiviati" row** with the count, opening `settings/archived-accounts`» with «an **«Archivio»
row** with the count of the archived accounts and the closed goals, opening `settings/archived-accounts`, which
shows both (redesign 3.4)». Add at the end of the cell: «The detail of an archived account or a closed goal is
read-only: «Ripristina» only. After a restore or an archive, the toast has «Annulla».»

In the §6.10 row, add at the end of the cell: «Redesign 3.4: «Entrate» and «Uscite» are figure cards of the
current period (§5.3, flows of one account); «Ultimi 8 mesi» is a line with an axis and a value for each month;
a bar splits the bank balance into the goals and «Liberi»; «Trasferisci» and «Nuova transazione» open the
transaction form with this account.»

In the §6.35 row, add: ««Archivio» (§6.5) lists the closed goals too (redesign 3.4).»

- [x] **Step 5: §17.1.7 Web Conti (line 2005)**

Replace «archiving asks and has no undo, «Ripristina» is the way back.» with «archiving asks first, and the toast
has «Annulla» (changed 2026-12-05, redesign 3.4). «Ripristina» in «Archivio» also brings it back.»

- [x] **Step 6: The Expo path in `docs/redesign.md` §3.4**

In the «Expo» line of 3.4, replace `app/profile/archived-accounts.tsx` with `app/settings/archived-accounts.tsx`.

- [x] **Step 7: Commit**

```bash
git commit -m "docs(spec): archived accounts count in the net worth; Conti and Archivio of redesign 3.4" -- docs/superpowers/specs/2026-09-10-saldo-poc-spec.md docs/redesign.md
```

---

### Task 9: Gates

- [x] **Step 1: Run the gates, forced and without the filter**

```bash
eval "$(fnm env)" && fnm use 22
rtk proxy pnpm lint
rtk proxy pnpm typecheck --force
rtk proxy pnpm test --force
```

Expected: no `lint/…` line and no `× Some errors were emitted while running checks.` in the lint output; no
TypeScript error; every test passes. `apps/web` and `apps/mobile` call `netWorth`: their tests must still pass.
A failure that `main` also has is not from this plan: name it in your report and continue.

- [x] **Step 2: Tick the steps of this plan and commit**

```bash
git commit -m "docs(plans): tick redesign 3.4a" -- docs/superpowers/plans/2026-12-05-redesign-3-4a-accounts-core-strings.md
```

---

## Report

Report these items to the user:

1. The commits, with their hashes.
2. The output of each gate: the last lines of lint, typecheck and test.
3. The keys that you reused in place of a new key («Reused keys» below).
4. Each place where you did not follow this plan, and why.
5. The decisions to confirm: the «Decisions» list above (Q1–Q18 that this plan touches) and the «Decisions made
   while writing this plan».

---

## Reused keys

The agent of this plan writes here each key of Task 7 that it did not add, with the existing key that has its
text. Plans 3.4b and 3.4c read this list.

| Key of Task 7 | Existing key | Text (it / en) |
| --- | --- | --- |
| `accounts.balanceShort` | `txForm.balance` | Saldo / Balance |

---

## Review fixes

Round 1 of the review of 3.4 (2026-12-05). Only `packages/**` changes. The web and phone agents switch to the new
APIs after this round.

- [x] **R1. `closedGoalSummary` finds the close movement.** The old rule took every transfer on the close day for
  the close. A top-up on the close day read as 0 saved. Both apps write the close transfer in the same database
  transaction as `archivedAt`, with `createdAt` at that instant (web) or just after it (phone). The rule now takes
  the pocket↔parent transfer of the close day with `createdAt ≥ archivedAt`. The signature changes to
  `closedGoalSummary(pocket, txs, closedOn)`, and `txs` carry `createdAt` (`ClosedGoalTx`). `archiveList` takes
  `ClosedGoalTx[]` too.
- [x] **R2. One outcome rule.** `ClosedGoalSummary` adds `outcome` (`'spent' | 'returned' | 'mixed' | 'empty'`)
  and `lead` (the figure of the row: the larger of `spent` and `returned`, `spent` on a tie; null when empty).
  New keys `goals.closedEmpty` and `goals.closedEmptySentence`. `AccountDetail` adds `inGoals`.
- [x] **R3. `canUndoGoalRestore` refuses what can fill the goal later.** It also refuses a row dated after today
  that touches the goal, and a live recurrence in or out of it. The rows of the goal's earlier life stay: they add
  up to zero. The signature adds `recurrences: readonly GoalRecurrenceRef[]` as the fourth parameter. The two
  callers pass their recurrences (`apps/mobile/src/db/goalService.ts`, `apps/web/src/server/write/goals.ts`).
- [x] **R4. The ticks of the 8-month line.** The tick step is one major unit at least (`10 ** minorDigits`). Each
  tick is an integer multiple of the step, so no float error builds up, and a duplicate is dropped.
  `balanceLineGeometry` takes an optional `minorDigits` (default 2). The apps pass the currency's minor digits.
- [x] **R6. `parseMinorUnits(text): MinorUnits | null`** in `money.ts`: 1 to 15 plain digits and a safe integer.
  The prefill of a transaction amount (web `formView.ts`, phone `goalExpenseForm`) and the goal target use it.
- [x] **R5. The goal presets live in core** (`views/goalPresets.ts`): `goalPresets`, `goalPresetParams`,
  `goalPrefill` and `ACCOUNT_NAME_MAX` (in `entities.ts`, used by `accountSchema`). `goalPrefill` reads untrusted
  params. It cuts the name without splitting a character, and it keeps a target the keypad can hold. The apps
  still have their copies; the app agents switch to core.
