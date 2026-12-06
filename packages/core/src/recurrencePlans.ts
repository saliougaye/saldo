import type { LocalDate } from './dates';
import type { Account, Recurrence, RecurrenceRule, Transaction } from './entities';
import type { MinorUnits } from './money';
import type { PeriodDef } from './period';
import { touchesClosedGoal } from './pockets';
import {
  materializeOccurrences,
  type NewOccurrence,
  nextOccurrence,
  type RecurrenceSchedule,
  recurrenceHorizonEnd,
  type StopRecurrencePlan,
} from './recurrence';
import { withinUndoWindow } from './undo';

/**
 * The cadence chips of the recurrence form (redesign 3.6): «Ogni mese», «Ogni 2 mesi», «Ogni settimana», «Ogni
 * anno». Any other cadence is «Personalizzato…».
 */
export const RECURRENCE_PRESETS = [
  { key: 'monthly', frequency: 'monthly', interval: 1 },
  { key: 'bimonthly', frequency: 'monthly', interval: 2 },
  { key: 'weekly', frequency: 'weekly', interval: 1 },
  { key: 'yearly', frequency: 'yearly', interval: 1 },
] as const;

export type RecurrencePresetKey = (typeof RECURRENCE_PRESETS)[number]['key'];

export type RecurrenceCadence = Pick<Recurrence, 'frequency' | 'interval'>;

/** The chip of a cadence, or `custom` when no chip names it. */
export function recurrencePresetOf(cadence: RecurrenceCadence): RecurrencePresetKey | 'custom' {
  const preset = RECURRENCE_PRESETS.find(
    (each) => each.frequency === cadence.frequency && each.interval === cadence.interval,
  );
  return preset === undefined ? 'custom' : preset.key;
}

/** The cadence of a chip. */
export function recurrencePresetCadence(key: RecurrencePresetKey): RecurrenceCadence {
  const preset = RECURRENCE_PRESETS.find((each) => each.key === key);
  if (preset === undefined) throw new RangeError(`Unknown recurrence preset ${key}`);
  return { frequency: preset.frequency, interval: preset.interval };
}

/** The next `count` dates a schedule fires on, strictly after `after` («Prossime: …»). Fewer once it ends. */
export function nextOccurrences(
  schedule: RecurrenceSchedule,
  after: LocalDate,
  count: number,
): LocalDate[] {
  const dates: LocalDate[] = [];
  let from = after;
  while (dates.length < count) {
    const date = nextOccurrence(schedule, from);
    if (date === null) break;
    dates.push(date);
    from = date;
  }
  return dates;
}

/**
 * Where «Dopo N volte» starts to count (§5.9, review 3.6 R2): the start of the series on the same cadence; else the
 * first date that the new cadence fires after today, where `planRecurrenceFormSave` starts the new series. Both apps
 * pass the result to `endDateAfterCount`.
 */
export function recurrenceCountAnchor(
  recurrence: Pick<Recurrence, 'frequency' | 'interval' | 'startDate'>,
  cadence: RecurrenceCadence,
  today: LocalDate,
): LocalDate {
  if (cadence.frequency === recurrence.frequency && cadence.interval === recurrence.interval) {
    return recurrence.startDate;
  }
  return (
    nextOccurrence({ ...cadence, startDate: recurrence.startDate, endDate: null }, today) ??
    recurrence.startDate
  );
}

/**
 * The occurrences that must exist and do not yet (§5.9, redesign 3.6 D2). The phone runs it after every
 * recurrence write and on start; the web server runs it after a recurrence write of the web. Both build the ids
 * with `occurrenceId`, so the two apps never make two rows for one date. `existingIds` holds tombstones too.
 */
export function pendingOccurrences(input: {
  recurrences: readonly Recurrence[];
  existingIds: ReadonlySet<string>;
  def: PeriodDef;
  today: LocalDate;
}): NewOccurrence[] {
  const horizonEnd = recurrenceHorizonEnd(input.def, input.today);
  return input.recurrences.flatMap((recurrence) =>
    materializeOccurrences(recurrence, input.existingIds, horizonEnd),
  );
}

/** A recurrence to create, before the repository stamps it. */
export type NewRecurrence = Omit<Recurrence, 'createdAt' | 'updatedAt' | 'deletedAt'>;

/** The writes of a change of a recurrence, from the form or from a new rule. */
export interface RecurrenceChangePlan {
  /** False when the values are the stored ones: the app writes nothing. */
  changed: boolean;
  /** Rows that take the new amount and description, each keeping its own date. */
  updateOccurrenceIds: string[];
  /** Upcoming rows that go. */
  tombstoneOccurrenceIds: string[];
  /** The edited series after the change: deleted when it never fired. */
  current: { endDate: LocalDate | null; template: Recurrence['template']; delete: boolean };
  /** The series that carries on from the split date, or null. */
  create: NewRecurrence | null;
}

export type RecurrenceChangeResult =
  | { ok: true; plan: RecurrenceChangePlan }
  | { ok: false; reason: 'closedGoal' | 'ended' | 'invalid' };

export interface RecurrenceChangeInput {
  recurrence: Recurrence;
  /** Every live occurrence of this recurrence. */
  occurrences: readonly { id: string; date: LocalDate }[];
  /** For the closed-goal rule (§5.14). */
  accounts: readonly Pick<Account, 'id' | 'type' | 'archivedAt'>[];
  today: LocalDate;
  /** The id of the series that a split starts. */
  newId: string;
}

/** «Le modifiche valgono per»: «Le prossime» or «Anche quelle già registrate» (redesign 3.6 D3). */
export type RecurrenceFormScope = 'following' | 'all';

function changePlan(
  input: RecurrenceChangeInput,
  rule: RecurrenceRule,
  template: Recurrence['template'],
  scope: RecurrenceFormScope,
): RecurrenceChangePlan {
  const { recurrence, occurrences, today } = input;
  const templateChanged =
    template.amount !== recurrence.template.amount ||
    template.description !== recurrence.template.description;
  const cadenceChanged =
    rule.frequency !== recurrence.frequency || rule.interval !== recurrence.interval;
  const endChanged = rule.endDate !== recurrence.endDate;
  const upcoming = occurrences.filter((row) => row.date > today);
  const past = occurrences.filter((row) => row.date <= today);
  // A series with no row recorded yet has nothing to keep: a new amount or name edits it in place, whatever the
  // scope. The id stays and the upcoming rows take the new values (3.6i, U4). The ids are fixed
  // (`${recurrenceId}:${date}`), so the rows are updated, never tombstoned and made again.
  const started = past.length > 0;
  const rewrite = templateChanged && (scope === 'all' || !started);
  const currentTemplate = rewrite ? template : recurrence.template;

  // The same series goes on: the end moves, and «Anche quelle già registrate» rewrites every row.
  if (!cadenceChanged && !(templateChanged && scope === 'following' && started)) {
    const end = rule.endDate;
    const gone = upcoming.filter((row) => end !== null && row.date > end);
    const goneIds = new Set(gone.map((row) => row.id));
    return {
      changed: rewrite || endChanged,
      updateOccurrenceIds: rewrite
        ? occurrences.filter((row) => !goneIds.has(row.id)).map((row) => row.id)
        : [],
      tombstoneOccurrenceIds: gone.map((row) => row.id),
      current: { endDate: end, template: currentTemplate, delete: false },
      create: null,
    };
  }

  // A split (§5.9 «Changing the rule»): the old series ends today, its upcoming rows go, and a new series starts
  // on the first date of the new rule after today, anchored on the old start.
  const start = nextOccurrence(
    {
      frequency: rule.frequency,
      interval: rule.interval,
      startDate: recurrence.startDate,
      endDate: rule.endDate,
    },
    today,
  );
  const keepsPast = past.length > 0;
  return {
    changed: true,
    updateOccurrenceIds: rewrite ? past.map((row) => row.id) : [],
    tombstoneOccurrenceIds: upcoming.map((row) => row.id),
    current: {
      endDate: keepsPast ? today : recurrence.endDate,
      template: currentTemplate,
      delete: !keepsPast,
    },
    create:
      start === null
        ? null
        : {
            id: input.newId,
            frequency: rule.frequency,
            interval: rule.interval,
            startDate: start,
            endDate: rule.endDate,
            template,
          },
  };
}

/**
 * A new rule for a recurrence (§5.9, §6.34): same cadence, only the end moves; a new cadence splits the series.
 * Moved from the phone's `recurrenceService.changeRecurrenceRule` (redesign 3.6).
 */
export function planRecurrenceRuleChange(
  input: RecurrenceChangeInput & { rule: RecurrenceRule },
): RecurrenceChangeResult {
  // A contribution to a closed goal stays stopped: restarting it moves money into an archived pocket (§5.14).
  if (touchesClosedGoal(input.recurrence.template, input.accounts)) {
    return { ok: false, reason: 'closedGoal' };
  }
  return {
    ok: true,
    plan: changePlan(input, input.rule, input.recurrence.template, 'following'),
  };
}

export interface RecurrenceFormValues {
  amount: MinorUnits;
  description: string;
  rule: RecurrenceRule;
  scope: RecurrenceFormScope;
}

/**
 * «Salva» of «Modifica ricorrenza» (redesign 3.6, D3). Amount and name follow the scope: «Le prossime» splits the
 * series at its next date, «Anche quelle già registrate» rewrites the rows already recorded too. A series with no
 * recorded row changes in place, whatever the scope (3.6i, U4). Cadence and end follow the rule of
 * `planRecurrenceRuleChange`: a new cadence always splits. A series that has ended is read-only.
 */
export function planRecurrenceFormSave(
  input: RecurrenceChangeInput & { values: RecurrenceFormValues },
): RecurrenceChangeResult {
  const { recurrence, values } = input;
  if (touchesClosedGoal(recurrence.template, input.accounts)) {
    return { ok: false, reason: 'closedGoal' };
  }
  if (nextOccurrence(recurrence, input.today) === null) return { ok: false, reason: 'ended' };
  if (!Number.isSafeInteger(values.amount) || values.amount <= 0) {
    return { ok: false, reason: 'invalid' };
  }
  const template = {
    ...recurrence.template,
    amount: values.amount,
    description: values.description.trim(),
  };
  return { ok: true, plan: changePlan(input, values.rule, template, values.scope) };
}

/**
 * What «Interrompi» returns for «Annulla» (redesign 3.6, D4): a full revert. The series gets its old end (or
 * comes back, when the stop deleted it), and the upcoming rows that the stop removed come back.
 */
export interface StopRecurrenceUndo {
  recurrenceId: string;
  /** The instant of the stop: the tombstones carry it or a later one. */
  stoppedAt: string;
  /** The stop deleted the series, because it never fired. */
  deleted: boolean;
  endDateBefore: LocalDate | null;
  /** The end that the stop wrote; null when it deleted the series. */
  endDateAfter: LocalDate | null;
  tombstonedOccurrenceIds: string[];
}

export function stopRecurrenceUndo(input: {
  recurrence: Pick<Recurrence, 'id' | 'endDate'>;
  plan: StopRecurrencePlan;
  stoppedAt: string;
}): StopRecurrenceUndo {
  return {
    recurrenceId: input.recurrence.id,
    stoppedAt: input.stoppedAt,
    deleted: input.plan.deleteRecurrence,
    endDateBefore: input.recurrence.endDate,
    endDateAfter: input.plan.deleteRecurrence ? null : input.plan.endDate,
    tombstonedOccurrenceIds: [...input.plan.tombstoneOccurrenceIds],
  };
}

/** The rows that «Annulla» reads: the series and each row of the token by id, tombstones included. */
export interface StopRecurrenceUndoState {
  recurrence: Pick<Recurrence, 'id' | 'endDate' | 'deletedAt'> | null;
  occurrences: readonly Pick<Transaction, 'id' | 'recurrenceId' | 'deletedAt'>[];
}

/**
 * «Annulla» after «Interrompi» (D4). True only inside `UNDO_WINDOW_MS`, while the series and its removed rows are
 * as the stop left them. A crafted token can only undo a stop of this series: each row must belong to it, and the
 * old end must be later than the new one, or open.
 */
export function canUndoStopRecurrence(
  undo: StopRecurrenceUndo,
  state: StopRecurrenceUndoState,
  nowMs: number,
): boolean {
  if (!withinUndoWindow(undo.stoppedAt, nowMs)) return false;
  const { recurrence } = state;
  if (recurrence === null || recurrence.id !== undo.recurrenceId) return false;
  if (undo.deleted) {
    if (undo.endDateAfter !== null) return false;
    if (recurrence.deletedAt === null || recurrence.deletedAt < undo.stoppedAt) return false;
  } else {
    if (recurrence.deletedAt !== null || undo.endDateAfter === null) return false;
    if (recurrence.endDate !== undo.endDateAfter) return false;
    // A stop only ends a series earlier.
    if (undo.endDateBefore !== null && undo.endDateBefore <= undo.endDateAfter) return false;
  }
  const rows = new Map(state.occurrences.map((row) => [row.id, row]));
  for (const id of undo.tombstonedOccurrenceIds) {
    const row = rows.get(id);
    if (row === undefined || row.recurrenceId !== undo.recurrenceId) return false;
    if (row.deletedAt === null || row.deletedAt < undo.stoppedAt) return false;
  }
  return true;
}
