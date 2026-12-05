import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readServerSettings } from '../../../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);
type Caller = ReturnType<typeof createCaller>;

/**
 * One row for every admin procedure, queries too. The first test fails when a procedure has no row, so a new
 * procedure cannot ship without its guard check.
 */
const CALLS: Record<string, (caller: Caller) => Promise<unknown>> = {
  'admin.accounts.list': (c) => c.admin.accounts.list(),
  'admin.accounts.detail': (c) => c.admin.accounts.detail({ id: 'someone' }),
  'admin.accounts.promote': (c) => c.admin.accounts.promote({ id: 'someone' }),
  'admin.accounts.revoke': (c) => c.admin.accounts.revoke({ id: 'someone' }),
  'admin.accounts.restore': (c) => c.admin.accounts.restore({ id: 'someone' }),
  'admin.accounts.delete': (c) => c.admin.accounts.delete({ id: 'someone', confirmation: 'x' }),
  'admin.invites.list': (c) => c.admin.invites.list(),
  'admin.invites.mint': (c) => c.admin.invites.mint({ ttlDays: 7 }),
  'admin.invites.revoke': (c) => c.admin.invites.revoke({ id: 'someone' }),
  'admin.instance.get': (c) => c.admin.instance.get(),
  'admin.settings.get': (c) => c.admin.settings.get(),
  'admin.settings.saveName': (c) => c.admin.settings.saveName({ name: 'Rubato' }),
  'admin.settings.saveRegistration': (c) => c.admin.settings.saveRegistration({ mode: 'open' }),
  'admin.settings.saveSmtp': (c) =>
    c.admin.settings.saveSmtp({ host: 'evil.test', port: '25', user: '', from: 'a@evil.test' }),
  'admin.settings.removeSmtp': (c) => c.admin.settings.removeSmtp(),
  'admin.settings.sendTest': (c) => c.admin.settings.sendTest(),
  'admin.mcp.get': (c) => c.admin.mcp.get(),
  'admin.mcp.save': (c) => c.admin.mcp.save({ enabled: false }),
};

async function callerFor(headers: Headers): Promise<Caller> {
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

beforeAll(async () => {
  harness = await createTestDatabase();
});
afterEach(async () => {
  await harness.reset();
});
afterAll(async () => {
  await harness.close();
});

describe('SECURITY GUARD: every admin procedure (redesign 3.6d)', () => {
  it('has a row in this table', () => {
    const paths = Object.keys(appRouter._def.procedures).filter((path) =>
      path.startsWith('admin.'),
    );
    expect(paths.sort()).toEqual(Object.keys(CALLS).sort());
  });

  it.each(Object.entries(CALLS))('%s answers FORBIDDEN to a member', async (_path, call) => {
    const member = await createTestSession(harness.db, 'Bob');
    const caller = await callerFor(new Headers({ authorization: member.bearer }));
    await expect(call(caller)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it.each(Object.entries(CALLS))(
    '%s answers UNAUTHORIZED without a session',
    async (_path, call) => {
      const caller = await callerFor(new Headers());
      await expect(call(caller)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    },
  );

  it("a member's refused writes change nothing", async () => {
    const member = await createTestSession(harness.db, 'Bob');
    const caller = await callerFor(new Headers({ authorization: member.bearer }));
    await expect(caller.admin.settings.saveName({ name: 'Rubato' })).rejects.toThrow();
    await expect(caller.admin.mcp.save({ enabled: false })).rejects.toThrow();
    await expect(caller.admin.accounts.promote({ id: member.userId })).rejects.toThrow();
    const settings = await readServerSettings(harness.db);
    expect(settings.instanceName.value).not.toBe('Rubato');
    expect(settings.mcpEnabled.value).toBe(true);
  });
});
