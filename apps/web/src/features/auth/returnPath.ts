import { safeReturnPath } from '@saldo/core';

/**
 * `?next=` of `/login` and `/register` (redesign 3.7, E5, B6): the first value, when `safeReturnPath` accepts it.
 * Next gives an array for a repeated parameter. Anything else is ignored, never an error: null means `/home`.
 */
export function returnPathParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return safeReturnPath(first);
}

/** A link between `/login` and `/register` that keeps the return path. It checks the path again. */
export function withReturnPath(path: '/login' | '/register', next: string | null): string {
  const safe = safeReturnPath(next);
  return safe === null ? path : `${path}?${new URLSearchParams({ next: safe }).toString()}`;
}
