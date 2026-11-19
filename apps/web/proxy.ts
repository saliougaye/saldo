import type { NextRequest } from 'next/server';
import { env } from './src/server/env';
import { sessionGate } from './src/server/http/sessionGate';

/** Next 16's middleware. Spec §06: the app pages need a session cookie. */
export function proxy(request: NextRequest): Response | undefined {
  return sessionGate(request, env().publicUrl) ?? undefined;
}

export const config = {
  matcher: [
    '/home/:path*',
    '/transactions/:path*',
    '/stats/:path*',
    '/accounts/:path*',
    '/budgets/:path*',
    '/profile/:path*',
    '/admin/:path*',
  ],
};
