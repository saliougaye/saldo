import { type TRPC_ERROR_CODE_KEY, TRPCError } from '@trpc/server';

/**
 * The reason a write function refused a write (`src/server/write/*`: `invalid`, `conflict`,
 * `notFound`, or a reason of the feature such as `closedGoal`). It travels as the `cause` of the
 * `TRPCError`, and the error formatter copies it to `data.reason` for the client's `writeErrors.ts`.
 */
export class WriteFailed extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = 'WriteFailed';
  }
}

const CODES: Record<string, TRPC_ERROR_CODE_KEY> = {
  invalid: 'BAD_REQUEST',
  conflict: 'CONFLICT',
  notFound: 'NOT_FOUND',
};

/**
 * A mutation's last line: a write function's result, returned as it is when it worked, thrown as a
 * `TRPCError` when it did not. A reason without its own HTTP code is a `BAD_REQUEST`: the user can
 * fix it, the server is fine.
 */
export function unwrapWrite<R extends { ok: boolean }>(result: R): Extract<R, { ok: true }> {
  if (result.ok) return result as Extract<R, { ok: true }>;
  const reason = 'error' in result && typeof result.error === 'string' ? result.error : 'invalid';
  throw new TRPCError({
    code: CODES[reason] ?? 'BAD_REQUEST',
    message: reason,
    cause: new WriteFailed(reason),
  });
}

/** A form checks its own gaps before it sends: a missing field on the server is a broken client. */
export function invalidInput(): TRPCError {
  return new TRPCError({
    code: 'BAD_REQUEST',
    message: 'invalid',
    cause: new WriteFailed('invalid'),
  });
}
