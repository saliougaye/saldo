import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../env';

/**
 * The writes of Profile whose «Annulla» sends a payload back (redesign 3.6, D4). One key for each label: a
 * signature of one kind of undo is never valid for another kind.
 */
export type UndoLabel = 'category-archive' | 'tag-merge' | 'tag-delete' | 'recurrence-stop';

/** What a write returns for «Annulla», and what «Annulla» sends back: the payload and the server's signature. */
export interface SignedUndo<T> {
  undo: T;
  signature: string;
}

/**
 * JSON with the keys of every object in sorted order, and without `undefined` fields. The signature must not
 * depend on the order in which a client rebuilds the object.
 */
export function canonicalJson(value: unknown): string {
  if (value === undefined) return 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, field]) => field !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonicalJson(field)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** A key for one label, made from `JWT_SECRET`, as `closeToken.ts` makes its own. */
function signingKey(label: UndoLabel): Buffer {
  return createHmac('sha256', env().secret).update(`saldo/undo/${label}/v1`).digest();
}

function signatureOf(label: UndoLabel, userId: string, undo: unknown): string {
  return createHmac('sha256', signingKey(label))
    .update(canonicalJson([userId, undo]))
    .digest('base64url');
}

/** Signs the payload of an undo for this user. The write returns it to the client as it is. */
export function signUndo<T>(label: UndoLabel, userId: string, undo: T): SignedUndo<T> {
  return { undo, signature: signatureOf(label, userId, undo) };
}

/**
 * True when the server issued this token to this user for this label, and nobody changed a field since. The
 * caller then checks the stored rows with the core `canUndo…` rule: a genuine token can be too late.
 */
export function undoIsGenuine<T>(label: UndoLabel, userId: string, token: SignedUndo<T>): boolean {
  const expected = Buffer.from(signatureOf(label, userId, token.undo));
  const sent = Buffer.from(token.signature);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
