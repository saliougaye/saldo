import type {
  AccountDraftTotals,
  BudgetDraftView,
  GoalDeadlineChoice,
  GoalDraftPreview,
  PeriodKind,
} from '@saldo/core';
import { parseLocalDate } from '@saldo/core';
import { type AppLocale, formatDayMonth, formatLongDate, formatMonthYear } from './format';
import type { RichMessage } from './goalText';
import type { Translate } from './translate';

/**
 * The sentences of the redesign v2 forms (redesign 3.5). Each takes a result of `@saldo/core` and returns the key
 * and its variables: the phone hands a `RichMessage` to `<Trans>`, the web to `richText`. No app writes a money
 * sentence itself (D21). A web client component imports this file as `@saldo/i18n/formText`.
 */

/** «Tra 6 mesi · maggio 2027», «Entro il 15 marzo 2027», «Senza scadenza». */
export function goalDeadlineChipLabel(
  choice: GoalDeadlineChoice,
  t: Translate,
  locale: AppLocale,
): string {
  if (choice.key === 'none') return t('goals.deadlineNone');
  if (choice.key === 'current') {
    return t('goals.dueCurrent', { date: formatLongDate(choice.date, locale) });
  }
  if (choice.key === '2y') return t('goals.due2y');
  const { year, month } = parseLocalDate(choice.date);
  const label = formatMonthYear({ year, month }, locale);
  return t(choice.key === '6m' ? 'goals.due6m' : 'goals.due1y', { month: label });
}

/** The live box of the goal form: the sentence, then a muted note («Senza scadenza non c’è un ritmo da tenere.»). */
export function goalDraftMessage(
  preview: GoalDraftPreview,
  deps: { money: (minor: number) => string; periodKind: PeriodKind; locale: AppLocale },
): { action: RichMessage; note: RichMessage | null } {
  const { money } = deps;
  switch (preview.kind) {
    case 'noTarget':
      return { action: { key: 'goals.liveNoTarget', vars: {} }, note: null };
    case 'reached':
      return { action: { key: 'goals.liveReached', vars: {} }, note: null };
    case 'perPeriod':
      return {
        action: {
          key: `goals.perPeriod_${deps.periodKind}`,
          vars: { amount: money(preview.perPeriod) },
        },
        note: null,
      };
    case 'lastPeriod':
      return {
        action: {
          key: 'goals.lastPeriod',
          vars: { amount: money(preview.missing), count: preview.days },
          count: preview.days,
        },
        note: null,
      };
    case 'noDeadline':
      return {
        action: { key: 'goals.missingSentence', vars: { amount: money(preview.missing) } },
        note: { key: 'goals.noPace', vars: {} },
      };
    case 'expired':
      return {
        action: {
          key: 'goals.expiredSentence',
          vars: {
            amount: money(preview.missing),
            date: formatDayMonth(preview.deadline, deps.locale),
          },
        },
        note: null,
      };
  }
}

/** The live box of the account form: the spendable total before and after, or the net worth. */
export function accountDraftMessage(
  totals: AccountDraftTotals,
  money: (minor: number) => string,
): RichMessage {
  return totals.included
    ? {
        key: 'accounts.liveSpendable',
        vars: { before: money(totals.spendable.before), after: money(totals.spendable.after) },
      }
    : { key: 'accounts.liveOutside', vars: { amount: money(totals.netWorth.after) } };
}

/** The live box of the budget form: one or two lines. `category` is the name of the chosen category, or the names. */
export function budgetDraftMessages(
  view: BudgetDraftView,
  deps: { t: Translate; money: (minor: number) => string; category: string },
): RichMessage[] {
  const { t, money } = deps;
  if (view.state === 'noCategory') return [{ key: 'budgets.missing_categories', vars: {} }];
  const soFar: RichMessage = {
    key: 'budgets.liveSoFar',
    vars: { amount: money(view.spent), category: deps.category },
  };
  if (view.state === 'noLimit') return [soFar, { key: 'budgets.missing_amount', vars: {} }];
  // With a limit, one sentence (mockup `nuovo.html`): «Con questo limite …» already says what was spent.
  const state =
    view.state === 'overLimit'
      ? t('budgets.liveOverLimit')
      : view.state === 'overPace'
        ? t('budgets.liveOverPace')
        : t('targets.inLine');
  return [
    {
      key: 'budgets.liveWith',
      vars: { state, spent: money(view.spent), limit: money(view.limit) },
    },
  ];
}

/** «la tacca è oggi, giorno 19 di 30». */
export function budgetPaceCaption(
  view: Pick<BudgetDraftView, 'day' | 'days'>,
  t: Translate,
): string {
  return t('budgets.paceCaption', { day: view.day, days: view.days });
}

/**
 * «Spesa, Svago e Casa»: names joined with commas, and `common.and` before the last (`budgets.takenNote`, a budget
 * of several categories). Hand-built from the catalog's own «e», so the phone and the web read the same words; no
 * code of either app uses `Intl.ListFormat`.
 */
export function nameList(names: readonly string[], t: Translate): string {
  const last = names[names.length - 1];
  if (last === undefined) return '';
  if (names.length === 1) return last;
  return `${names.slice(0, -1).join(', ')} ${t('common.and')} ${last}`;
}
