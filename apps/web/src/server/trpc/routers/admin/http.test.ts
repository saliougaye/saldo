import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GET, POST } from '../../../../../app/api/trpc/[trpc]/route';
import { invites, serverSettings, user } from '../../../db/schema';
import { env } from '../../../env';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession, sessionCookie } from '../../../test/session';

let harness: TestDatabase;

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

/** A request to `/api/trpc` as the browser sends it: the cookie session, and the Origin header on a write. */
async function call(
  path: string,
  cookie: string,
  options: { input?: unknown; write?: boolean } = {},
): Promise<{ status: number; body: string }> {
  const origin = new URL(env().publicUrl).origin;
  if (options.write === true) {
    const response = await POST(
      new Request(`${origin}/api/trpc/${path}`, {
        method: 'POST',
        headers: { cookie, origin, 'content-type': 'application/json' },
        body: JSON.stringify(options.input ?? null),
      }),
    );
    return { status: response.status, body: await response.text() };
  }
  const query =
    options.input === undefined
      ? ''
      : `?input=${encodeURIComponent(JSON.stringify(options.input))}`;
  const response = await GET(
    new Request(`${origin}/api/trpc/${path}${query}`, { headers: { cookie } }),
  );
  return { status: response.status, body: await response.text() };
}

describe('SECURITY GUARD: /api/trpc never answers an invite code or the SMTP password (D18)', () => {
  it('only the mint answer holds the code; the list holds neither the code nor its hash', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const cookie = await sessionCookie(admin.token);
    const minted = await call('admin.invites.mint', cookie, {
      input: { label: 'Http', ttlDays: 7 },
      write: true,
    });
    expect(minted.status).toBe(200);
    const code = (JSON.parse(minted.body) as { result: { data: { code: string } } }).result.data
      .code;
    // The control: the one answer that must hold it, does.
    expect(minted.body).toContain(code);

    const list = await call('admin.invites.list', cookie);
    expect(list.status).toBe(200);
    expect(list.body).toContain('Http');
    expect(list.body).not.toContain(code);
    expect(list.body).not.toContain(code.replaceAll('-', ''));
    const [stored] = await harness.db.select({ codeHash: invites.codeHash }).from(invites);
    expect(list.body).not.toContain(stored?.codeHash ?? 'no hash');
  });

  it('no settings answer holds the SMTP password or its envelope', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const cookie = await sessionCookie(admin.token);
    const password = 'Pw-Http-e2e-7310';
    const saved = await call('admin.settings.saveSmtp', cookie, {
      input: {
        host: 'smtp.http.test',
        port: '2525',
        user: 'postino',
        from: 'saldo@http.test',
        password,
      },
      write: true,
    });
    expect(saved.status).toBe(200);
    expect(saved.body).not.toContain(password);

    const settings = await call('admin.settings.get', cookie);
    expect(settings.body).toContain('smtp.http.test');
    expect(settings.body).not.toContain(password);
    const [row] = await harness.db
      .select()
      .from(serverSettings)
      .where(eq(serverSettings.key, 'smtp'));
    const envelope = (row?.value as { password?: string } | undefined)?.password ?? 'none';
    expect(settings.body).not.toContain(envelope);
  });

  it("a member gets 403 and none of an account's facts", async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    await harness.db
      .update(user)
      .set({ email: 'root@http.test', emailVerified: true })
      .where(eq(user.id, admin.userId));
    const member = await createTestSession(harness.db, 'Bob');
    const answer = await call('admin.accounts.detail', await sessionCookie(member.token), {
      input: { id: admin.userId },
    });
    expect(answer.status).toBe(403);
    expect(answer.body).not.toContain('root@http.test');
    // The control: the admin's own request holds it.
    const own = await call('admin.accounts.detail', await sessionCookie(admin.token), {
      input: { id: admin.userId },
    });
    expect(own.body).toContain('root@http.test');
  });
});
