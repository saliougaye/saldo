/**
 * How long «Annulla» works after a delete, a close or a restore (§5.12, §17.1.3). The toast lasts 5 s; this window
 * only stops a late or replayed request from bringing back a change from long before.
 */
export const UNDO_WINDOW_MS = 10 * 60 * 1000;

/** True while `nowMs` is at most `UNDO_WINDOW_MS` after the instant `at` (an ISO string). False for a bad instant. */
export function withinUndoWindow(at: string, nowMs: number): boolean {
  const ms = Date.parse(at);
  return !Number.isNaN(ms) && nowMs - ms <= UNDO_WINDOW_MS;
}
