import { safeReturnPath } from '@saldo/core';
import { getSessionCookie } from 'better-auth/cookies';

/**
 * Spec §06: a fast first filter for the app pages. It only looks for the session cookie, so a
 * forged, expired or revoked cookie passes. The real check is `authenticate()`, in the tRPC context
 * and in `requireWebUser`. Never use this to decide access to data.
 *
 * The redirect is built on `PUBLIC_URL`: behind a reverse proxy the request's own host is internal.
 * Redesign 3.7 (E5, B6): it carries the page as `?next=`, only when `safeReturnPath` accepts it.
 */
export function sessionGate(request: Request, publicUrl: string): Response | null {
  if (getSessionCookie(request) !== null) return null;
  const asked = new URL(request.url);
  const login = new URL('/login', publicUrl);
  const next = safeReturnPath(`${asked.pathname}${asked.search}`);
  if (next !== null) login.searchParams.set('next', next);
  return Response.redirect(login, 307);
}
