import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { isAdmin } from '../../../auth/admin';
import { user } from '../../../db/schema';
import { createTestDatabase, type TestDatabase } from '../../../test/harness';
import { createTestSession } from '../../../test/session';
import { FIXTURE_NOW } from '../../../write/fixtures';
import { createContext } from '../../context';
import { createCallerFactory } from '../../init';
import { appRouter } from '../../router';
import { adminAccountsRouter } from './accounts';

let harness: TestDatabase;
const createCaller = createCallerFactory(appRouter);

/** English, so the resolved sentences are those of `en.ts`. */
async function callerFor(bearer: string) {
  const headers = new Headers({ authorization: bearer, 'accept-language': 'en' });
  return createCaller(await createContext({ headers, db: harness.db, now: FIXTURE_NOW }));
}

async function setEmail(userId: string, email: string) {
  await harness.db.update(user).set({ email, emailVerified: true }).where(eq(user.id, userId));
}

async function adminAndMember() {
  const admin = await createTestSession(harness.db, 'Root', 'admin');
  const member = await createTestSession(harness.db, 'Bob');
  return { admin, member, caller: await callerFor(admin.bearer) };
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

describe('admin.accounts.list (redesign 3.6d)', () => {
  it('gives every account with its line, its role and the counts', async () => {
    const { admin, member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    const list = await caller.admin.accounts.list();
    expect(list.total).toBe(2);
    expect(list.revoked).toBe(0);
    const root = list.rows.find((row) => row.id === admin.userId);
    const bob = list.rows.find((row) => row.id === member.userId);
    expect(root).toMatchObject({ name: 'Root', admin: true, revoked: false });
    // A synthetic address is never shown (spec §06). The test session counts as a sign-in now.
    expect(root?.subtitle).toMatch(/^no email · last sign-in \S/);
    expect(bob).toMatchObject({ name: 'Bob', admin: false, initials: 'BO' });
    expect(bob?.subtitle).toMatch(/^bob@example\.test · last sign-in \S/);
  });
});

describe('admin.accounts.detail (redesign 3.6d)', () => {
  it('gives the facts in the mockup order (M11) and the actions of the stored row', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    const detail = await caller.admin.accounts.detail({ id: member.userId });
    expect(detail?.facts.map((fact) => fact.label)).toEqual([
      'Email',
      'Created',
      'Last sign-in',
      'Passkeys',
      'Synced rows',
      'Role',
    ]);
    expect(detail?.facts.find((fact) => fact.id === 'role')?.value).toBe('Member');
    expect(detail?.actions).toEqual({
      self: false,
      promote: true,
      revoke: true,
      restore: false,
      delete: true,
    });
    expect(detail?.deleteConfirmation).toEqual({
      label: 'Type their email to confirm',
      expected: 'bob@example.test',
    });
  });

  it('asks for the name when the address is synthetic (M13)', async () => {
    const { member, caller } = await adminAndMember();
    const detail = await caller.admin.accounts.detail({ id: member.userId });
    expect(detail?.deleteConfirmation).toEqual({
      label: 'Type their name to confirm',
      expected: 'Bob',
    });
    expect(detail?.email).toBeNull();
  });

  it("offers nothing on one's own account", async () => {
    const { admin, caller } = await adminAndMember();
    const detail = await caller.admin.accounts.detail({ id: admin.userId });
    expect(detail?.actions).toEqual({
      self: true,
      promote: false,
      revoke: false,
      restore: false,
      delete: false,
    });
  });

  it('gives null for an id that names no account', async () => {
    const { caller } = await adminAndMember();
    expect(await caller.admin.accounts.detail({ id: 'nobody' })).toBeNull();
  });
});

describe('admin.accounts writes (redesign 3.6d)', () => {
  it('revokes and restores a member', async () => {
    const { member, caller } = await adminAndMember();
    await caller.admin.accounts.revoke({ id: member.userId });
    expect((await caller.admin.accounts.detail({ id: member.userId }))?.revoked).toBe(true);
    await caller.admin.accounts.restore({ id: member.userId });
    expect((await caller.admin.accounts.detail({ id: member.userId }))?.revoked).toBe(false);
  });

  it('promotes a member', async () => {
    const { member, caller } = await adminAndMember();
    await caller.admin.accounts.promote({ id: member.userId });
    expect(await isAdmin(harness.db, member.userId)).toBe(true);
  });

  it("SECURITY GUARD: refuses to revoke one's own account", async () => {
    const { admin, caller } = await adminAndMember();
    await expect(caller.admin.accounts.revoke({ id: admin.userId })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { reason: 'self' },
    });
    expect((await caller.admin.accounts.detail({ id: admin.userId }))?.revoked).toBe(false);
  });

  it("SECURITY GUARD: refuses to delete one's own account, even with the right confirmation", async () => {
    const { admin, caller } = await adminAndMember();
    await expect(
      caller.admin.accounts.delete({ id: admin.userId, confirmation: 'Root' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', cause: { reason: 'self' } });
    expect(await caller.admin.accounts.detail({ id: admin.userId })).not.toBeNull();
  });

  it('SECURITY GUARD: keeps the last admin — no path leaves the instance without one', async () => {
    const admin = await createTestSession(harness.db, 'Root', 'admin');
    const caller = await callerFor(admin.bearer);
    await expect(caller.admin.accounts.revoke({ id: admin.userId })).rejects.toThrow();
    await expect(
      caller.admin.accounts.delete({ id: admin.userId, confirmation: 'Root' }),
    ).rejects.toThrow();
    expect(await isAdmin(harness.db, admin.userId)).toBe(true);
    // There is no demotion: the spec offers none (§17.1.7).
    expect(Object.keys(adminAccountsRouter._def.procedures).sort()).toEqual([
      'delete',
      'detail',
      'list',
      'promote',
      'restore',
      'revoke',
    ]);
  });

  it('SECURITY GUARD: refuses a delete with a wrong typed email, and the account stays', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    await expect(
      caller.admin.accounts.delete({ id: member.userId, confirmation: 'other@example.test' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', cause: { reason: 'emailMismatch' } });
    expect(await caller.admin.accounts.detail({ id: member.userId })).not.toBeNull();
  });

  it('deletes with the typed email, checked on the server, case and blanks aside', async () => {
    const { member, caller } = await adminAndMember();
    await setEmail(member.userId, 'bob@example.test');
    await caller.admin.accounts.delete({ id: member.userId, confirmation: '  BOB@example.test ' });
    expect(await caller.admin.accounts.detail({ id: member.userId })).toBeNull();
  });

  it('SECURITY GUARD: does not trust the button state (M10)', async () => {
    const { member, caller } = await adminAndMember();
    // Restore is not offered on an active account.
    await expect(caller.admin.accounts.restore({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
      cause: { reason: 'conflict' },
    });
    await caller.admin.accounts.revoke({ id: member.userId });
    // Promote and revoke are not offered on a revoked account.
    await expect(caller.admin.accounts.promote({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(caller.admin.accounts.revoke({ id: member.userId })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(await isAdmin(harness.db, member.userId)).toBe(false);
    // An unknown id is NOT_FOUND, not a crash.
    await expect(caller.admin.accounts.promote({ id: 'nobody' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
