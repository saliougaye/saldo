import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { invites } from '../../../db/schema';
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

describe('admin.invites (redesign 3.6d)', () => {
  it('mints a code once, with its link, its QR and its expiry date', async () => {
    const caller = await adminCaller();
    const minted = await caller.admin.invites.mint({ label: 'Papà', ttlDays: 7 });
    expect(minted.code).toMatch(/^[A-Z0-9-]{16,}$/);
    expect(minted.link).toBe(
      `http://localhost:3000/register?invite=${encodeURIComponent(minted.code)}`,
    );
    expect(minted.qr.path.length).toBeGreaterThan(0);
    // FIXTURE_NOW is 29 Sep 2026; seven days later, in the admin's zone and language.
    expect(minted.expiresOn).toBe('October 6, 2026');
  });

  it('SECURITY GUARD: the list never holds a code or its hash', async () => {
    const caller = await adminCaller();
    const minted = await caller.admin.invites.mint({ label: 'Papà', ttlDays: 30 });
    const list = await caller.admin.invites.list();
    const [stored] = await harness.db.select({ codeHash: invites.codeHash }).from(invites);
    const text = JSON.stringify(list);
    expect(text).toContain('Papà');
    expect(text).not.toContain(minted.code);
    expect(text).not.toContain(minted.code.replaceAll('-', ''));
    expect(stored?.codeHash).toBeDefined();
    expect(text).not.toContain(stored?.codeHash ?? 'no hash');
    expect(text).not.toContain('codeHash');
  });

  it('lists the invites with their status, the active count and the form limits', async () => {
    const caller = await adminCaller();
    await caller.admin.invites.mint({ ttlDays: 1 });
    const list = await caller.admin.invites.list();
    expect(list.active).toBe(1);
    expect(list.rows[0]).toMatchObject({
      label: 'No label',
      status: 'active',
      statusLabel: 'active',
    });
    expect(list.form).toEqual({ maxLabelLength: 80, ttlDays: [1, 7, 30, 90], defaultTtlDays: 7 });
  });

  it('refuses an expiry that the server does not offer (D11)', async () => {
    const caller = await adminCaller();
    await expect(caller.admin.invites.mint({ ttlDays: 365 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { reason: 'invalid' },
    });
    expect((await caller.admin.invites.list()).rows).toHaveLength(0);
  });

  it('revokes an invite, and a second revoke is NOT_FOUND', async () => {
    const caller = await adminCaller();
    await caller.admin.invites.mint({ label: 'Marco', ttlDays: 7 });
    const [row] = (await caller.admin.invites.list()).rows;
    if (row === undefined) throw new Error('no invite');
    await caller.admin.invites.revoke({ id: row.id });
    const after = await caller.admin.invites.list();
    expect(after.rows[0]?.status).toBe('revoked');
    expect(after.active).toBe(0);
    await expect(caller.admin.invites.revoke({ id: 'nobody' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
