import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from '../../../../src/server/test/harness';
import { createTestSession, sessionCookie } from '../../../../src/server/test/session';
import { seedOnboarded } from '../../../../src/server/write/fixtures';
import { GET, POST } from './route';

let harness: TestDatabase;
const ORIGIN = 'http://localhost:3000';

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

function searchUrl(query: string): string {
  const input = encodeURIComponent(JSON.stringify({ query }));
  return `${ORIGIN}/api/trpc/search.query?input=${input}`;
}

describe('/api/trpc', () => {
  it('answers a query for the cookie session', async () => {
    const session = await createTestSession(harness.db);
    await seedOnboarded(harness.db, session.userId);
    const response = await GET(
      new Request(searchUrl('Risparmi'), {
        headers: { cookie: await sessionCookie(session.token) },
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { result: { data: unknown } };
    expect(JSON.stringify(body.result.data)).toContain('acc-savings');
  });

  it('answers 401 without a session', async () => {
    const response = await GET(new Request(searchUrl('x')));
    expect(response.status).toBe(401);
  });

  it('refuses a POST from another origin before tRPC runs', async () => {
    const session = await createTestSession(harness.db);
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/search.query`, {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          cookie: await sessionCookie(session.token),
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: { code: 'forbidden_origin', message: 'This request comes from another site' },
    });
  });

  it('refuses a POST without an Origin header', async () => {
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/search.query`, { method: 'POST', body: '{}' }),
    );
    expect(response.status).toBe(403);
  });

  it('refuses a body that declares more than the cap before tRPC reads it (review 3.6 R5)', async () => {
    const session = await createTestSession(harness.db);
    const response = await POST(
      new Request(`${ORIGIN}/api/trpc/profile.import.preview`, {
        method: 'POST',
        headers: {
          origin: ORIGIN,
          cookie: await sessionCookie(session.token),
          'content-type': 'application/json',
          'content-length': String(9_000_000),
        },
        body: '{}',
      }),
    );
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: 'payload_too_large' } });
  });
});
