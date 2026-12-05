import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings, user } from '../../../db/schema';
import { testEmailThrottle } from '../../../mail/testThrottle';
import { readServerSettings } from '../../../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
const PASSWORD = 'Pw-Segreta-4821';

async function callerAt(bearer: string, now: Date) {
  const headers = new Headers({ authorization: bearer, 'accept-language': 'en' });
  return createCaller(await createContext({ headers, db: harness.db, now }));
}

async function admin(email: string | null = null) {
  const session = await createTestSession(harness.db, 'Root', 'admin');
  if (email !== null) {
    await harness.db
      .update(user)
      .set({ email, emailVerified: true })
      .where(eq(user.id, session.userId));
  }
  return { session, caller: await callerAt(session.bearer, FIXTURE_NOW) };
}

const SMTP = {
  host: 'smtp.example.test',
  port: '2525',
  user: 'postino',
  from: 'Saldo <saldo@example.test>',
  password: PASSWORD,
};

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  testEmailThrottle.reset();
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('admin.settings.get (redesign 3.6d)', () => {
  it('gives the three settings, the registration locked by the environment (M8)', async () => {
    const { caller } = await admin();
    const settings = await caller.admin.settings.get();
    expect(settings.name).toMatchObject({ value: 'Saldo test', locked: null });
    expect(settings.registration.value).toBe('open');
    expect(settings.registration.locked).toContain('REGISTRATION=open');
    expect(settings.registration.choices.map((choice) => choice.value)).toEqual([
      'open',
      'first-user',
      'invite',
      'closed',
    ]);
    expect(settings.registration.choices[0]).toEqual({
      value: 'open',
      label: 'Open',
      note: 'anyone can create an account',
    });
    expect(settings.smtp).toEqual({ value: null, locked: null, hasRow: false });
  });

  it('SECURITY GUARD: never gives the SMTP password, only that there is one', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    const settings = await caller.admin.settings.get();
    expect(settings.smtp.value).toMatchObject({
      host: 'smtp.example.test',
      port: 2525,
      user: 'postino',
      passwordSet: true,
      passwordReadable: true,
    });
    expect(settings.smtp.hasRow).toBe(true);
    const [row] = await harness.db
      .select()
      .from(serverSettings)
      .where(eq(serverSettings.key, 'smtp'));
    const envelope = (row?.value as { password?: string } | undefined)?.password ?? 'none';
    const text = JSON.stringify(settings);
    expect(text).not.toContain(PASSWORD);
    expect(text).not.toContain(envelope);
  });
});

describe('admin.settings writes (redesign 3.6d)', () => {
  it('saves the name, and an empty name brings the default back', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveName({ name: 'Casa' });
    expect((await readServerSettings(harness.db)).instanceName.value).toBe('Casa');
    await caller.admin.settings.saveName({ name: '' });
    expect((await readServerSettings(harness.db)).instanceName.value).toBe('Saldo test');
  });

  it('refuses a registration mode that the environment sets (locked)', async () => {
    const { caller } = await admin();
    await expect(caller.admin.settings.saveRegistration({ mode: 'closed' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { reason: 'locked' },
    });
    expect((await readServerSettings(harness.db)).registration.value).toBe('open');
  });

  it('keeps the stored password when the field stays empty, and asks again for a new host', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    const { password: _password, ...withoutPassword } = SMTP;
    await caller.admin.settings.saveSmtp(withoutPassword);
    expect((await caller.admin.settings.get()).smtp.value?.passwordSet).toBe(true);
    await expect(
      caller.admin.settings.saveSmtp({ ...withoutPassword, host: 'smtp.other.test' }),
    ).rejects.toMatchObject({ cause: { reason: 'passwordRequired' } });
  });

  it('removes the SMTP configuration', async () => {
    const { caller } = await admin();
    await caller.admin.settings.saveSmtp(SMTP);
    await caller.admin.settings.removeSmtp();
    expect((await caller.admin.settings.get()).smtp.value).toBeNull();
  });
});

describe('admin.settings.sendTest (D17, A14)', () => {
  it('says so when the admin has no real address', async () => {
    const { caller } = await admin();
    expect(await caller.admin.settings.sendTest()).toEqual({ ok: false, error: 'syntheticEmail' });
  });

  it('says so when mail is not configured', async () => {
    const { caller } = await admin('root@example.test');
    expect(await caller.admin.settings.sendTest()).toEqual({ ok: false, error: 'notConfigured' });
  });

  it('SECURITY GUARD: allows one test for each admin every 10 seconds', async () => {
    const { session, caller } = await admin('root@example.test');
    await caller.admin.settings.sendTest();
    await expect(caller.admin.settings.sendTest()).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      cause: { reason: 'tooSoon' },
    });
    const later = await callerAt(session.bearer, new Date(FIXTURE_NOW.getTime() + 10_000));
    expect(await later.admin.settings.sendTest()).toEqual({ ok: false, error: 'notConfigured' });
    // Another admin has a limit of its own.
    const other = await admin('other@example.test');
    expect(await other.caller.admin.settings.sendTest()).toEqual({
      ok: false,
      error: 'notConfigured',
    });
  });

  it("SECURITY GUARD: takes no recipient — the test goes to the admin's own address only", async () => {
    const { caller } = await admin();
    // An input is ignored: the procedure has no input parser, and the answer names the admin's case.
    const send = caller.admin.settings.sendTest as unknown as (input: unknown) => Promise<unknown>;
    expect(await send({ to: 'stranger@example.test' })).toEqual({
      ok: false,
      error: 'syntheticEmail',
    });
  });
});
