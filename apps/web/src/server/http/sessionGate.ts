import { getSessionCookie } from 'better-auth/cookies';

/**
 * Spec §06: a fast first filter for the app pages. It only looks for the session cookie, so a
 * forged, expired or revoked cookie passes. The real check is `authenticate()`, in the tRPC context
 * and in `requireWebUser`. Never use this to decide access to data.
 *
 * The redirect is built on `PUBLIC_URL`: behind a reverse proxy the request's own host is internal.
 */
export function sessionGate(request: Request, publicUrl: string): Response | null {
  if (getSessionCookie(request) !== null) return null;
  return Response.redirect(new URL('/login', publicUrl), 307);
}
