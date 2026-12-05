import { SAVINGS_TYPES } from '../accounts';
import { type LocalDate, monthEndAfter } from '../dates';
import type { Account } from '../entities';
import { type GoalAccount, goalProgress } from '../goals';
import { goalAdvice } from '../goalTargets';
import type { LedgerTx } from '../ledger';
import type { MinorUnits } from '../money';
import type { PeriodDef } from '../period';
import { emptyGoalForm, type GoalFormValues } from './goalForm';

/** The chips of «Entro» (redesign 3.5, mockup `forms.js` 43). */
export type GoalDeadlineKey = 'current' | 'none' | '6m' | '1y' | '2y';
export type GoalDeadlineChoice =
  | { key: 'none'; date: null }
  | { key: 'current' | '6m' | '1y' | '2y'; date: LocalDate };

const MONTHS_OF = { '6m': 6, '1y': 12, '2y': 24 } as const;

/** The date of a chip: the last day of the month 6, 12 or 24 months after today's. */
export function goalDeadlineDate(key: keyof typeof MONTHS_OF, today: LocalDate): LocalDate {
  return monthEndAfter(today, MONTHS_OF[key]);
}

/**
 * «Senza scadenza», «Tra 6 mesi», «Tra un anno», «Tra 2 anni». `extra` is the stored deadline of an edit, or the
 * last date picked with «Scegli una data»: it comes first as «Entro il {data}» when no other chip has it.
 */
export function goalDeadlineChoices(
  today: LocalDate,
  extra: LocalDate | null,
): GoalDeadlineChoice[] {
  const fixed: GoalDeadlineChoice[] = [
    { key: 'none', date: null },
    { key: '6m', date: goalDeadlineDate('6m', today) },
    { key: '1y', date: goalDeadlineDate('1y', today) },
    { key: '2y', date: goalDeadlineDate('2y', today) },
  ];
  if (extra === null || fixed.some((choice) => choice.date === extra)) return fixed;
  return [{ key: 'current', date: extra }, ...fixed];
}

/** The first account of a list that is not a savings or an investment account, else the first one. */
export function firstSpendingAccount<T extends Pick<Account, 'type'>>(
  accounts: readonly T[],
): T | null {
  return accounts.find((account) => !SAVINGS_TYPES.includes(account.type)) ?? accounts[0] ?? null;
}

/**
 * A new goal form (redesign 3.5): «Tra un anno», and the first spending account of `candidates`
 * (`pocketParentCandidates`). A preset (`applyGoalPreset`) changes them.
 */
export function newGoalForm(
  today: LocalDate,
  candidates: readonly Pick<Account, 'id' | 'type'>[],
): GoalFormValues {
  return {
    ...emptyGoalForm(),
    deadline: goalDeadlineDate('1y', today),
    parentAccountId: firstSpendingAccount(candidates)?.id ?? null,
  };
}

/** What the live box of the goal form says (redesign 3.5, mockup `liveGoal`). */
export type GoalDraftPreview =
  | { kind: 'noTarget' }
  | { kind: 'reached' }
  | { kind: 'perPeriod'; perPeriod: MinorUnits }
  | { kind: 'lastPeriod'; missing: MinorUnits; days: number }
  | { kind: 'noDeadline'; missing: MinorUnits }
  | { kind: 'expired'; missing: MinorUnits; deadline: LocalDate };

const DRAFT_ID = '__draft__';

/**
 * The goal of the form, measured as `goalProgress` measures a saved one (§5.14): per app period, rounded up in
 * minor units. A new goal starts today with `alreadySaved`; an edit is the pocket and its ledger with the draft's
 * target and deadline.
 */
export function goalDraftPreview(input: {
  target: MinorUnits;
  deadline: LocalDate | null;
  today: LocalDate;
  def: PeriodDef;
  /** «Già messi da parte» of a new goal. Not read for an edit. */
  alreadySaved: MinorUnits;
  /** An edit: the goal and the ledger rows that touch it. Null for a new goal. */
  pocket: {
    goal: Pick<GoalAccount, 'id' | 'openingBalance' | 'goalStartDate'>;
    txs: readonly LedgerTx[];
  } | null;
}): GoalDraftPreview {
  if (input.target <= 0) return { kind: 'noTarget' };
  const goal: GoalAccount =
    input.pocket === null
      ? {
          id: DRAFT_ID,
          openingBalance: Math.max(0, input.alreadySaved),
          goalTarget: input.target,
          goalDeadline: input.deadline,
          goalStartDate: input.today,
        }
      : { ...input.pocket.goal, goalTarget: input.target, goalDeadline: input.deadline };
  const advice = goalAdvice(goalProgress(goal, input.pocket?.txs ?? [], input.today, input.def));
  switch (advice.kind) {
    case 'reached':
      return { kind: 'reached' };
    case 'noDeadline':
      return { kind: 'noDeadline', missing: advice.missing };
    case 'expired':
      return { kind: 'expired', missing: advice.missing, deadline: input.deadline ?? input.today };
    case 'lastPeriod':
      return { kind: 'lastPeriod', missing: advice.missing, days: advice.days };
    case 'perPeriod':
      return { kind: 'perPeriod', perPeriod: advice.perPeriod };
  }
}
