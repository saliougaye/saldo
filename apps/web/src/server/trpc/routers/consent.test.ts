import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GET as authGet } from '../../../../app/api/auth/[...all]/route';
import { oauthConsent } from '../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../test/harness';
import { createTestClient, TEST_REDIRECT } from '../../test/oauth';
import { createTestSession, sessionCookie } from '../../test/session';
import { createContext } from '../context';
import { createCallerFactory } from '../init';
import { appRouter } from '../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const ORIGIN = 'http://localhost:3000';
const VERIFIER = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  vi.useRealTimers();
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

async function member(name: string) {
  const session = await createTestSession(harness.db, name);
  return { ...session, cookie: await sessionCookie(session.token) };
}

async function callerFor(bearer: string | null) {
  const headers = new Headers();
  if (bearer !== null) headers.set('authorization', bearer);
  return createCaller(await createContext({ headers, db: harness.db }));
}

/** The browser of `cookie` opens a client's authorize link; the plugin sends it to the consent page. */
async function consentQuery(cookie: string, clientId: string): Promise<URLSearchParams> {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: TEST_REDIRECT,
    scope: 'read write offline_access',
    state: 'st-1',
    code_challenge: CHALLENGE,
    code_challenge_method: 'S256',
    resource: `${ORIGIN}/mcp`,
  });
  const response = await authGet(
    new Request(`${ORIGIN}/api/auth/oauth2/authorize?${params.toString()}`, {
      headers: { cookie },
    }),
  );
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get('location') ?? '', ORIGIN);
  expect(location.pathname).toBe('/oauth/consent');
  return location.searchParams;
}

const consents = () => harness.db.select().from(oauthConsent);

describe('consent.answer (redesign 3.7e, E15)', () => {
  it('refuses a caller without a session and writes nothing', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const anonymous = await callerFor(null);
    await expect(
      anonymous.consent.answer({ query, accept: true, scopes: ['read'] }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(await consents()).toEqual([]);
  });

  it('writes the consent of the session user, never of the person who opened the request', async () => {
    const ada = await member('Ada');
    const bob = await member('Bob');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const asBob = await callerFor(bob.bearer);
    const { redirectTo } = await asBob.consent.answer({ query, accept: true, scopes: ['read'] });
    expect(redirectTo.startsWith('/api/auth/oauth2/authorize?')).toBe(true);
    const adas = await harness.db
      .select()
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, ada.userId));
    const bobs = await harness.db
      .select()
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, bob.userId));
    expect(adas).toEqual([]);
    expect(bobs).toHaveLength(1);
  });

  it('sends a tampered, unsigned, meaningless or expired request back to the consent page', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const params = await consentQuery(ada.cookie, clientId);
    const caller = await callerFor(ada.bearer);
    const tampered = new URLSearchParams(params);
    tampered.set('client_id', 'someone-else');
    const unsigned = new URLSearchParams(params);
    unsigned.delete('sig');
    for (const bad of [tampered, unsigned, new URLSearchParams('nothing')]) {
      await expect(
        caller.consent.answer({ query: bad.toString(), accept: true, scopes: ['read'] }),
      ).resolves.toEqual({ redirectTo: `/oauth/consent?${bad.toString()}` });
    }
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 11 * 60_000);
    await expect(
      caller.consent.answer({ query: params.toString(), accept: true, scopes: ['read'] }),
    ).resolves.toEqual({ redirectTo: `/oauth/consent?${params.toString()}` });
    expect(await consents()).toEqual([]);
  });

  it('sends the browser only to the redirect that the server signed', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const params = await consentQuery(ada.cookie, clientId);
    const caller = await callerFor(ada.bearer);
    const denied = await caller.consent.answer({
      query: params.toString(),
      accept: false,
      scopes: [],
    });
    const back = new URL(denied.redirectTo);
    expect(`${back.origin}${back.pathname}`).toBe(TEST_REDIRECT);
    expect(back.searchParams.get('error')).toBe('access_denied');
    const elsewhere = new URLSearchParams(params);
    elsewhere.set('redirect_uri', 'https://evil.example/cb');
    const refused = await caller.consent.answer({
      query: elsewhere.toString(),
      accept: false,
      scopes: [],
    });
    expect(refused.redirectTo.startsWith('/oauth/consent?')).toBe(true);
  });

  it('refuses chosen scopes without read, and writes nothing', async () => {
    const ada = await member('Ada');
    const { clientId } = await createTestClient(harness.db);
    const query = (await consentQuery(ada.cookie, clientId)).toString();
    const caller = await callerFor(ada.bearer);
    await expect(
      caller.consent.answer({ query, accept: true, scopes: ['write'] }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(await consents()).toEqual([]);
  });
});
