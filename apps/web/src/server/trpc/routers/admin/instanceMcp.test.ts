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

async function adminCaller() {
  const admin = await createTestSession(harness.db, 'Root', 'admin');
  const headers = new Headers({ authorization: admin.bearer, 'accept-language': 'en' });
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

describe('admin.instance.get (redesign 3.6d)', () => {
  it('gives the five facts, resolved', async () => {
    const caller = await adminCaller();
    const { rows } = await caller.admin.instance.get();
    expect(rows.map((row) => row.label)).toEqual([
      'Version',
      'Sync',
      'Attachments',
      'Address',
      'Default time zone',
    ]);
    expect(rows.find((row) => row.id === 'address')?.value).toBe('http://localhost:3000');
    expect(rows.find((row) => row.id === 'storage')?.note).toMatch(/^ATTACHMENT_STORAGE=/);
  });
});

describe('admin.mcp (redesign 3.6d)', () => {
  it('gives the switch, the numbers and what to give a client', async () => {
    const caller = await adminCaller();
    const mcp = await caller.admin.mcp.get();
    expect(mcp.enabled).toBe(true);
    expect(mcp.locked).toBeNull();
    expect(mcp.stats.totalUsers).toBe(1);
    expect(mcp.stats.connectorsAuthorized).toBe(0);
    expect(mcp.offBody).toBe('No connector is authorized right now: nothing stops.');
    expect(mcp.endpoint).toBe('http://localhost:3000/mcp');
    // A loopback address: no warning about plain http.
    expect(mcp.insecure).toBeNull();
  });

  it('switches off and on again', async () => {
    const caller = await adminCaller();
    await caller.admin.mcp.save({ enabled: false });
    expect((await readServerSettings(harness.db)).mcpEnabled.value).toBe(false);
    expect((await caller.admin.mcp.get()).enabled).toBe(false);
    await caller.admin.mcp.save({ enabled: true });
    expect((await caller.admin.mcp.get()).enabled).toBe(true);
  });
});
