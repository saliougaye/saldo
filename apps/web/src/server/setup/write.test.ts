import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { serverSettings } from '../db/schema';
import type { SettingsSource } from '../settings/serverSettings';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { createTestSession } from '../test/session';
import { saveSetupServer } from './write';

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

const now = new Date('2026-10-03T09:00:00Z');
const key = Buffer.alloc(32, 'A');

const noEnv: SettingsSource = {
  registration: null,
  instanceName: null,
  mcpEnabled: null,
  rpName: 'Saldo test',
  smtp: null,
  settingsKey: key,
};

async function row(key: string): Promise<unknown> {
  const [found] = await harness.db
    .select({ value: serverSettings.value })
    .from(serverSettings)
    .where(eq(serverSettings.key, key));
  return found?.value;
}

describe('saveSetupServer', () => {
  it('skips a value the environment locks and saves the rest', async () => {
    const ada = await createTestSession(harness.db, 'Ada', 'admin');
    const result = await saveSetupServer(
      harness.db,
      ada.userId,
      { name: 'Casa Rossi', mode: 'open' },
      now,
      { ...noEnv, registration: 'invite' },
    );
    expect(result).toEqual({ ok: true });
    await expect(row('instanceName')).resolves.toBe('Casa Rossi');
    await expect(row('registration')).resolves.toBeUndefined();
  });
});
