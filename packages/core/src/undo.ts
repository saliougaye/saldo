/**
 * How long «Annulla» works after a delete, an archive, a close, a stop, a merge or a restore (§5.12, §17.1.3): 60
 * seconds. The user decided this on 2026-12-06 (3.6i, U3). The toast with «Annulla» lasts 5 s (`motion.undoToastMs`);
 * the window also covers a slow request and a phone toast that a background pause keeps on screen, and it stops a late
 * or replayed request.
 */
export const UNDO_WINDOW_MS = 60 * 1000;

/** True while `nowMs` is at most `UNDO_WINDOW_MS` after the instant `at` (an ISO string). False for a bad instant. */
export function withinUndoWindow(at: string, nowMs: number): boolean {
  const ms = Date.parse(at);
  return !Number.isNaN(ms) && nowMs - ms <= UNDO_WINDOW_MS;
}
