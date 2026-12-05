import type { LocalDate, UserData } from '@saldo/core';
import { type AuthenticatedUser, authenticate } from '../auth/session';
import { getDb } from '../db/client';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { readUserData } from '../userData/read';
import { todayFor } from '../userData/today';

export interface TrpcContext {
  /** Null without a session. `userProcedure` narrows it. */
  user: AuthenticatedUser | null;
  db: ServerDatabase;
  /** One instant for the whole request: every procedure of a batch sees the same «now». */
  now: Date;
  acceptLanguage: string | null;
  /** The request headers. Better Auth reads the session from them to rename or delete a passkey (redesign 3.6). */
  headers: Headers;
  /**
   * The user's `UserData`, loaded on the first call and shared by every later call (spec §03). A
   * batch request has one context, so a page with five sections reads `sync_rows` one time.
   */
  userData: () => Promise<UserData>;
  /** «Today» in the user's time zone (§17.1.5). A procedure never reads the server clock itself. */
  today: () => Promise<{ today: LocalDate; timeZone: string }>;
}

export interface CreateContextInput {
  headers: Headers;
  db?: ServerDatabase;
  now?: Date;
  /** The projection. Injectable so a test can count the reads. */
  load?: (db: ServerDatabase, userId: string) => Promise<UserData>;
}

export async function createContext(input: CreateContextInput): Promise<TrpcContext> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();
  const load = input.load ?? readUserData;
  const user = await authenticate(input.headers);
  let pending: Promise<UserData> | null = null;
  const userData = (): Promise<UserData> => {
    if (user === null) return Promise.reject(new Error('no user in this context'));
    pending ??= load(db, user.id);
    return pending;
  };
  return {
    user,
    db,
    now,
    acceptLanguage: input.headers.get('accept-language'),
    headers: input.headers,
    userData,
    today: async () => todayFor((await userData()).settings, env().defaultTimeZone, now),
  };
}
