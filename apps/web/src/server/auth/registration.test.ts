import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { invites, user } from '../db/schema';
import type { ServerDatabase } from '../db/types';
import type { RegistrationMode } from '../env';
import { createTestDatabase, type TestDatabase } from '../test/harness';
import { ADMIN_ROLE, MEMBER_ROLE } from './admin';
import { createInvite, inviteIsUsable } from './invites';
import { completeRegistration, resolveRegistration, type UserStore } from './registration';
import { readRegistrationContext } from './registrationContext';

/**
 * Review 3.7, finding 3: a hook that runs once, right after the next `userCount` of `registration.ts`. A test puts
 * the other racer's row there, between the count and the rest of the registration.
 */
const countHook = vi.hoisted(() => ({ next: null as null | (() => Promise<void>) }));

vi.mock('./policy', async (importOriginal) => {
  const real = await importOriginal<typeof import('./policy')>();
  return {
    ...real,
    userCount: async (db: ServerDatabase) => {
      const count = await real.userCount(db);
      const hook = countHook.next;
      countHook.next = null;
      if (hook !== null) await hook();
      return count;
    },
  };
});

let harness: TestDatabase;

beforeAll(async () => {
  harness = await createTestDatabase();
});

afterEach(async () => {
  countHook.next = null;
  await harness.reset();
});

afterAll(async () => {
  await harness.close();
});

/** The half of Better Auth's internal adapter these two functions use, over the test database. */
function storeFor(db: ServerDatabase): UserStore {
  return {
    findUserById: async (id) => {
      const [row] = await db
        .select({ id: user.id, email: user.email })
        .from(user)
        .where(eq(user.id, id));
      return row ?? null;
    },
    createUser: async (input) => {
      const [row] = await db
        .insert(user)
        .values({ ...input, emailVerified: false })
        .returning({ id: user.id });
      if (row === undefined) throw new Error('insert returned no row');
      return row;
    },
  };
}

const context = (value: { name?: string; email?: string; invite?: string }) =>
  readRegistrationContext(JSON.stringify(value));

describe('resolveRegistration', () => {
  it('refuses an email another account already has', async () => {
    await harness.db
      .insert(user)
      .values({ id: 'u1', name: 'Ada', email: 'ada@example.com', emailVerified: false });
    await expect(
      resolveRegistration(harness.db, {
        mode: 'open',
        context: context({ name: 'Ada again', email: 'ADA@example.com' }),
        now: new Date(),
      }),
    ).rejects.toMatchObject({ body: { code: 'email_taken' } });
  });

  /**
   * The invite is what bounds «this email already has an account» (decision 7): an instance that is
   * not open must refuse before it answers, or an anonymous caller could read the address list.
   */
  it('refuses the invite before it says whether the email is taken', async () => {
    await harness.db
      .insert(user)
      .values({ id: 'u1', name: 'Ada', email: 'ada@example.com', emailVerified: false });
    await expect(
      resolveRegistration(harness.db, {
        mode: 'invite',
        context: context({
          name: 'Ada again',
          email: 'ada@example.com',
          invite: 'NOPE-NOPE-NOPE-NOPE',
        }),
        now: new Date(),
      }),
    ).rejects.toMatchObject({ body: { code: 'invalid_invite' } });
  });
});

describe('completeRegistration', () => {
  const resolved = { id: '11111111-1111-4111-8111-111111111111', name: 'Ada' };

  it('spends the invite and records whose it was', async () => {
    // With an account already there, so that the code is required and really gets spent (0.3h).
    await harness.db
      .insert(user)
      .values({ id: 'u1', name: 'Grace', email: 'grace@example.com', emailVerified: false });
    const { code, invite } = await createInvite(harness.db, {
      label: null,
      ttlDays: 7,
      createdBy: null,
      now: new Date(),
    });
    await completeRegistration(harness.db, {
      mode: 'invite',
      context: context({ name: 'Ada', email: 'ada@example.com', invite: code }),
      resolved,
      store: storeFor(harness.db),
      now: new Date(),
    });
    const [row] = await harness.db.select().from(invites).where(eq(invites.id, invite.id));
    expect(row?.usedAt).not.toBeNull();
    expect(row?.usedBy).toBe(resolved.id);
  });

  it('gives the invite back when the account cannot be written', async () => {
    await harness.db
      .insert(user)
      .values({ id: 'u1', name: 'Grace', email: 'grace@example.com', emailVerified: false });
    const { code, invite } = await createInvite(harness.db, {
      label: null,
      ttlDays: 7,
      createdBy: null,
      now: new Date(),
    });
    const failing: UserStore = {
      findUserById: async () => null,
      createUser: async () => {
        throw new Error('no room at the inn');
      },
    };
    await expect(
      completeRegistration(harness.db, {
        mode: 'invite',
        context: context({ name: 'Ada', email: 'ada@example.com', invite: code }),
        resolved,
        store: failing,
        now: new Date(),
      }),
    ).rejects.toThrow();
    const [row] = await harness.db.select().from(invites).where(eq(invites.id, invite.id));
    expect(row?.usedAt).toBeNull();
  });

  it('answers email_taken when the unique index refuses the row', async () => {
    await harness.db
      .insert(user)
      .values({ id: 'other', name: 'Other', email: 'ada@example.com', emailVerified: false });
    await expect(
      completeRegistration(harness.db, {
        mode: 'open',
        context: context({ name: 'Ada', email: 'ada@example.com' }),
        resolved,
        store: storeFor(harness.db),
        now: new Date(),
      }),
    ).rejects.toMatchObject({ body: { code: 'email_taken' } });
  });

  /**
   * The row exists and holds its owner's address; failing here would leave somebody who can never
   * register with that address again and has no passkey to sign in with. A role can be given back
   * (`user promote`), so the account wins over the role.
   */
  it('keeps the account when the role cannot be claimed', async () => {
    // `claimRoleForNewUser` is the only thing here that opens a transaction, so this breaks that and
    // nothing else.
    const withoutTransactions = new Proxy(harness.db, {
      get(target, property, receiver) {
        if (property === 'transaction') {
          return () => Promise.reject(new Error('the lock could not be taken'));
        }
        return Reflect.get(target, property, receiver);
      },
    }) as ServerDatabase;
    const created = await completeRegistration(withoutTransactions, {
      mode: 'open',
      context: context({ name: 'Ada', email: 'ada@example.com' }),
      resolved,
      store: storeFor(harness.db),
      now: new Date(),
    });
    expect(created.userId).toBe(resolved.id);
    const [row] = await harness.db.select().from(user).where(eq(user.id, resolved.id));
    expect(row?.email).toBe('ada@example.com');
    expect(row?.role).toBeNull();
  });

  /** Decision 12: this is «add a passkey» on an account that already exists. */
  it('does nothing when the id already names an account', async () => {
    await harness.db.insert(user).values({
      id: resolved.id,
      name: 'Ada',
      email: 'ada@example.com',
      emailVerified: false,
      role: MEMBER_ROLE,
    });
    const { invite } = await createInvite(harness.db, {
      label: null,
      ttlDays: 7,
      createdBy: null,
      now: new Date(),
    });
    const result = await completeRegistration(harness.db, {
      // A closed instance and no invite in the context: neither may stop an existing account from
      // adding a passkey, which is exactly what this path is.
      mode: 'closed',
      context: context({ name: '', email: '' }),
      resolved,
      store: storeFor(harness.db),
      now: new Date(),
    });
    expect(result).toEqual({ userId: resolved.id, created: false });
    const [row] = await harness.db.select().from(invites).where(eq(invites.id, invite.id));
    expect(row?.usedAt).toBeNull();
  });
  it('runs afterCreate for a new account and for nothing else', async () => {
    const created: string[] = [];
    const afterCreate = async (userId: string) => {
      created.push(userId);
    };
    const base = {
      mode: 'open' as const,
      context: context({ name: 'Ada', email: 'ada@example.com' }),
      resolved,
      store: storeFor(harness.db),
      now: new Date(),
      afterCreate,
    };
    await completeRegistration(harness.db, base);
    expect(created).toEqual([resolved.id]);
    // «Add a passkey» to that account: the id already names one, so nothing is created, nothing sent.
    const again = await completeRegistration(harness.db, base);
    expect(again).toEqual({ userId: resolved.id, created: false });
    expect(created).toEqual([resolved.id]);
  });

  it('succeeds when afterCreate throws: a mail that fails never fails a registration', async () => {
    const result = await completeRegistration(harness.db, {
      mode: 'open',
      context: context({ name: 'Ada', email: 'ada@example.com' }),
      resolved,
      store: storeFor(harness.db),
      now: new Date(),
      afterCreate: async () => {
        throw new Error('smtp down');
      },
    });
    expect(result).toEqual({ userId: resolved.id, created: true });
    const [row] = await harness.db.select().from(user).where(eq(user.id, resolved.id));
    expect(row?.email).toBe('ada@example.com');
  });

  /**
   * Redesign 3.7c (E14, C14): two people open `/setup` on an empty instance and create an account at the same
   * moment. Both pass «no account yet» before either row exists. `claimRoleForNewUser` makes one of them the admin;
   * the other must not stay as a member nobody invited.
   */
  describe('two first accounts at once', () => {
    const racers = [
      { id: '22222222-2222-4222-8222-222222222222', name: 'Ada', email: 'ada@example.com' },
      { id: '33333333-3333-4333-8333-333333333333', name: 'Grace', email: 'grace@example.com' },
    ] as const;

    /**
     * Lockstep: the first racer writes its row only after the second has reached `createUser` (so both counted no
     * account), and the second writes only after the first has finished. The database work stays in order.
     */
    function lockstep(db: ServerDatabase) {
      const store = storeFor(db);
      let secondArrived: () => void = () => undefined;
      const arrived = new Promise<void>((resolve) => {
        secondArrived = resolve;
      });
      let firstDone: () => void = () => undefined;
      const done = new Promise<void>((resolve) => {
        firstDone = resolve;
      });
      const first: UserStore = {
        findUserById: store.findUserById,
        createUser: async (input) => {
          await arrived;
          return store.createUser(input);
        },
      };
      const second: UserStore = {
        findUserById: store.findUserById,
        createUser: async (input) => {
          secondArrived();
          await done;
          return store.createUser(input);
        },
      };
      return { first, second, firstDone };
    }

    async function race(mode: RegistrationMode) {
      const { first, second, firstDone } = lockstep(harness.db);
      const [ada, grace] = racers;
      const one = completeRegistration(harness.db, {
        mode,
        context: context({ name: ada.name, email: ada.email }),
        resolved: { id: ada.id, name: ada.name },
        store: first,
        now: new Date(),
      }).finally(firstDone);
      const two = completeRegistration(harness.db, {
        mode,
        context: context({ name: grace.name, email: grace.email }),
        resolved: { id: grace.id, name: grace.name },
        store: second,
        now: new Date(),
      });
      return Promise.allSettled([one, two]);
    }

    it.each(['invite', 'closed', 'first-user'] as const)(
      'under %s, one becomes the admin and the other is refused and removed',
      async (mode) => {
        const [one, two] = await race(mode);
        expect(one.status).toBe('fulfilled');
        expect(two.status).toBe('rejected');
        expect(two.status === 'rejected' ? two.reason : null).toMatchObject({
          body: { code: 'registration_closed' },
        });
        const rows = await harness.db.select({ id: user.id, role: user.role }).from(user);
        expect(rows).toEqual([{ id: racers[0].id, role: ADMIN_ROLE }]);
      },
    );

    it('under open, both accounts stay and one of them is the admin', async () => {
      const results = await race('open');
      expect(results.map((result) => result.status)).toEqual(['fulfilled', 'fulfilled']);
      const roles = (await harness.db.select({ role: user.role }).from(user))
        .map((row) => row.role)
        .sort();
      expect(roles).toEqual([ADMIN_ROLE, MEMBER_ROLE].sort());
    });

    it('keeps the invite of a first account that loses the race (review 3.7, finding 3)', async () => {
      // A friend holds a CLI invite. The owner's account lands after the friend's count and before the rest.
      const { code, invite } = await createInvite(harness.db, {
        label: null,
        ttlDays: 7,
        createdBy: null,
        now: new Date(),
      });
      countHook.next = async () => {
        await harness.db.insert(user).values({
          id: 'owner',
          name: 'Owner',
          email: 'owner@example.com',
          emailVerified: false,
          role: ADMIN_ROLE,
        });
      };
      await expect(
        completeRegistration(harness.db, {
          mode: 'invite',
          context: context({ name: 'Friend', email: 'friend@example.com', invite: code }),
          resolved: { id: '44444444-4444-4444-8444-444444444444', name: 'Friend' },
          store: storeFor(harness.db),
          now: new Date(),
        }),
      ).rejects.toMatchObject({ body: { code: 'registration_closed' } });
      // The code still works: the friend can register again with it.
      expect(await inviteIsUsable(harness.db, code, new Date())).toBe(true);
      const [row] = await harness.db.select().from(invites).where(eq(invites.id, invite.id));
      expect(row?.usedAt).toBeNull();
      const ids = (await harness.db.select({ id: user.id }).from(user)).map((found) => found.id);
      expect(ids).toEqual(['owner']);
    });
  });
});
