import type { CloseGoalUndo } from '@saldo/core';
import type { ServerDatabase } from '../db/types';
import { loadRow } from '../userData/row';

/** What «Annulla» after a close sends back (D7): the token, and the version that the close wrote. */
export interface CloseToken {
  undo: CloseGoalUndo;
  expectedUpdatedAt: string;
}

/**
 * The token of a close, with the version of the goal that the close stamped: «Annulla» applies on top of it only.
 * Null when the goal cannot be read back (it should not happen after a close that worked).
 */
export async function closeToken(
  ctx: { db: ServerDatabase; user: { id: string } },
  undo: CloseGoalUndo,
): Promise<CloseToken | null> {
  const after = await loadRow(ctx.db, ctx.user.id, 'account', undo.goalId);
  return after.status === 'found' ? { undo, expectedUpdatedAt: after.row.updatedAt } : null;
}
