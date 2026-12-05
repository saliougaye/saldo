import type { RecurrenceWriteError } from '../../server/write/recurrences';

/** The lines of the recurrence form for every error the writes return, and for a throw. */
export function recurrenceWriteErrors(lines: {
  error_invalid: string;
  error_notFound: string;
  error_closedGoal: string;
  error_conflict: string;
  error_unexpected: string;
  /** `recurrence.endedNote`: the series ended while the form was open. */
  ended: string;
}): Record<RecurrenceWriteError | 'unexpected', string> {
  return {
    invalid: lines.error_invalid,
    notFound: lines.error_notFound,
    closedGoal: lines.error_closedGoal,
    conflict: lines.error_conflict,
    ended: lines.ended,
    unexpected: lines.error_unexpected,
  };
}
