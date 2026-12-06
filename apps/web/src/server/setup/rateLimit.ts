import { getIP } from 'better-auth/api';
import { env } from '../env';
import { createFixedWindowLimiter } from '../mcp/rateLimit';

/**
 * Redesign 3.7c (C11): the calls of `/setup` that run without a session, for each caller address. Ten a minute is
 * far more than a person needs to save one step, and few enough to stop a script. In memory and per process, like
 * the MCP limiter and Better Auth's own (§18).
 */
export const SETUP_REQUESTS_PER_MINUTE = 10;

const limiter = createFixedWindowLimiter({ max: SETUP_REQUESTS_PER_MINUTE, windowMs: 60_000 });

/**
 * The caller address as Better Auth reads it for its own limits (`auth.ts`: `x-forwarded-for`, `TRUSTED_PROXIES`).
 * No trustworthy address shares the key `unknown`: the wizard is open only while the instance has no account.
 */
export function allowSetupRequest(headers: Headers, now: Date): boolean {
  const address =
    getIP(headers, {
      advanced: {
        ipAddress: { ipAddressHeaders: ['x-forwarded-for'], trustedProxies: env().trustedProxies },
      },
    }) ?? 'unknown';
  return limiter.allow(address, now.getTime()).allowed;
}

export function resetSetupLimiterForTests(): void {
  limiter.reset();
}
