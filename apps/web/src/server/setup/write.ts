import { z } from 'zod';
import type { ServerDatabase } from '../db/types';
import { env } from '../env';
import { log, shortId } from '../log';
import { resolveSettings } from '../settings/resolve';
import type { SettingsSource } from '../settings/serverSettings';
import { saveInstanceName, saveRegistration } from '../settings/write';

/** The modes step 2 offers. `first-user` is what the wizard supersedes, so it is not one of them (decision 4). */
export const SETUP_MODES = ['invite', 'open', 'closed'] as const;
export type SetupMode = (typeof SETUP_MODES)[number];

const setupInputSchema = z.object({
  /** Trimmed by `saveInstanceName`; empty deletes the row. The 60 is `instanceNameRowSchema`'s. */
  name: z.string().max(60),
  mode: z.enum(SETUP_MODES),
});

export type SetupWriteResult = { ok: true } | { ok: false; error: 'invalid' };

/**
 * Step 2 of `/setup` (0.3h, decision 3), saved by the admin right after the passkey ceremony of step 3 (review 3.7,
 * finding 4). Only the account that became the admin can call it, so a person who lost the race for the instance
 * cannot leave their choices behind. A value the environment sets is **skipped, not refused** — the step showed it
 * locked, and the person is saving the rest. The rows name the admin as their author.
 */
export async function saveSetupServer(
  db: ServerDatabase,
  adminId: string,
  raw: unknown,
  now: Date,
  source: SettingsSource = env(),
): Promise<SetupWriteResult> {
  const parsed = setupInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const resolved = resolveSettings(source, []);
  if (resolved.instanceName.source !== 'env') {
    const named = await saveInstanceName(db, adminId, parsed.data.name, now, source);
    if (!named.ok) return { ok: false, error: 'invalid' };
  }
  if (resolved.registration.source !== 'env') {
    const moded = await saveRegistration(db, adminId, parsed.data.mode, now, source);
    if (!moded.ok) return { ok: false, error: 'invalid' };
  }
  log('setup', 'the server step of the first-run wizard was saved', {
    by: shortId(adminId),
    nameLocked: resolved.instanceName.source === 'env',
    modeLocked: resolved.registration.source === 'env',
  });
  return { ok: true };
}
