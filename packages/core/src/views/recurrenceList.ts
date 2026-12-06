import type { LocalDate } from '../dates';
import type { Recurrence } from '../entities';
import type { MinorUnits } from '../money';
import { nextOccurrence, occurrencesPerMonth, recurringMonthlyTotals } from '../recurrence';

export interface RecurrenceListRow {
  recurrence: Recurrence;
  /** The next date after today; null once the series has ended. */
  next: LocalDate | null;
  /** The amount of an average month («{x}/mese»), positive, rounded as the totals round it. */
  perMonth: MinorUnits;
}

/** One card of Ricorrenti: the live series of one cadence («Ogni mese», «Ogni 2 mesi»…). */
export interface RecurrenceGroup {
  frequency: Recurrence['frequency'];
  interval: number;
  rows: RecurrenceListRow[];
  /** «{x} al mese in uscita»: the expenses of the group in an average month. */
  expensePerMonth: MinorUnits;
}

export interface RecurrenceSummary {
  /** «Ogni mese, in media»: the fixed expenses and income of an average month, positive. */
  expense: MinorUnits;
  income: MinorUnits;
  /** «Le uscite fisse sono il {p}% delle entrate fisse»; null without fixed income. */
  sharePercent: number | null;
}

export interface RecurrenceListView {
  summary: RecurrenceSummary;
  groups: RecurrenceGroup[];
  /** «Finite»: the series that will not fire again, the last ended first. */
  ended: RecurrenceListRow[];
  /** The live series: the count of the menu item and of its hint («{n} attive»). */
  activeCount: number;
}

/** Monthly first, as the mockup: the cadence most series use. Then by interval. */
const FREQUENCY_ORDER: Record<Recurrence['frequency'], number> = {
  monthly: 0,
  weekly: 1,
  yearly: 2,
  daily: 3,
};

/**
 * Ricorrenti (redesign 3.6, §6.33): the summary, one group for each cadence of the live series, and «Finite».
 * A series is live while it fires after today. Transfers are listed, but they count in no total: they move money
 * between the user's own accounts. Tombstoned series are left out.
 */
export function recurrenceListView(
  recurrences: readonly Recurrence[],
  today: LocalDate,
): RecurrenceListView {
  const live: Recurrence[] = [];
  const ended: RecurrenceListRow[] = [];
  const groups = new Map<string, RecurrenceGroup>();
  for (const recurrence of recurrences) {
    if (recurrence.deletedAt !== null) continue;
    const next = nextOccurrence(recurrence, today);
    const row: RecurrenceListRow = {
      recurrence,
      next,
      perMonth: Math.round(recurrence.template.amount * occurrencesPerMonth(recurrence)),
    };
    if (next === null) {
      ended.push(row);
      continue;
    }
    live.push(recurrence);
    const key = `${recurrence.frequency}:${recurrence.interval}`;
    const group = groups.get(key) ?? {
      frequency: recurrence.frequency,
      interval: recurrence.interval,
      rows: [],
      expensePerMonth: 0,
    };
    group.rows.push(row);
    if (recurrence.template.kind === 'expense') group.expensePerMonth += row.perMonth;
    groups.set(key, group);
  }
  const totals = recurringMonthlyTotals(live);
  const byNext = (a: RecurrenceListRow, b: RecurrenceListRow) =>
    (a.next ?? '').localeCompare(b.next ?? '');
  const sorted = [...groups.values()].sort(
    (a, b) =>
      FREQUENCY_ORDER[a.frequency] - FREQUENCY_ORDER[b.frequency] || a.interval - b.interval,
  );
  for (const group of sorted) group.rows.sort(byNext);
  return {
    summary: {
      expense: totals.expense,
      income: totals.income,
      sharePercent: totals.income > 0 ? Math.round((totals.expense / totals.income) * 100) : null,
    },
    groups: sorted,
    ended: ended.sort((a, b) =>
      (b.recurrence.endDate ?? '').localeCompare(a.recurrence.endDate ?? ''),
    ),
    activeCount: live.length,
  };
}

/**
 * The title of a series (§6.33, review 3.6 R6): its description; else the transfer label for a transfer; else its
 * category name; else `''` (the app shows its «—»). Both apps call it, so a series has one name everywhere.
 */
export function recurrenceTitle(
  template: Pick<Recurrence['template'], 'kind' | 'description'>,
  categoryName: string | null,
  transferLabel: string,
): string {
  const description = template.description.trim();
  if (description !== '') return description;
  if (template.kind === 'transfer') return transferLabel;
  return categoryName ?? '';
}
