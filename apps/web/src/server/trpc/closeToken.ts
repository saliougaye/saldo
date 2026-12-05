import { createHmac, timingSafeEqual } from 'node:crypto';
import type { CloseGoalUndo } from '@saldo/core';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { loadRow } from '../userData/row';

/**
 * What «Annulla» after a close sends back (D7): the token, the version that the close wrote, and the server's
 * signature of both. The server cannot check every field against the stored rows (a recurrence's old end date,
 * the rows that the close removed), so it accepts only a token that it issued itself.
 */
export interface CloseToken {
  undo: CloseGoalUndo;
  expectedUpdatedAt: string;
  signature: string;
}

/** A key for close tokens only, made from `JWT_SECRET`: a signature here is never valid in another place. */
function signingKey(): Buffer {
  return createHmac('sha256', env().secret).update('saldo/close-goal-undo/v1').digest();
}

/** The HMAC-SHA256 of the user, the version and every field of the token, in a fixed order. */
function signatureOf(userId: string, undo: CloseGoalUndo, expectedUpdatedAt: string): string {
  const fields = [
    userId,
    expectedUpdatedAt,
    undo.goalId,
    undo.closedAt,
    undo.createdTransactionIds,
    undo.tombstonedTransactionIds,
    undo.recurrences.map((edit) => [edit.id, edit.deleted, edit.endDateBefore, edit.endDateAfter]),
  ];
  return createHmac('sha256', signingKey()).update(JSON.stringify(fields)).digest('base64url');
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
  if (after.status !== 'found') return null;
  const expectedUpdatedAt = after.row.updatedAt;
  return { undo, expectedUpdatedAt, signature: signatureOf(ctx.user.id, undo, expectedUpdatedAt) };
}

/** True when the server issued this token to this user, and nobody changed a field since. */
export function closeTokenIsGenuine(userId: string, token: CloseToken): boolean {
  const expected = Buffer.from(signatureOf(userId, token.undo, token.expectedUpdatedAt));
  const sent = Buffer.from(token.signature);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
