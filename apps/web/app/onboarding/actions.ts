'use server';

import { headers } from 'next/headers';
import { webLocale } from '../../src/i18n/locale';
import { requireWebUser } from '../../src/server/auth/currentUser';
import { getDb } from '../../src/server/db/client';
import { env } from '../../src/server/env';
import {
  type FirstRunResult,
  finishWebOnboarding,
  firstRunInputSchema,
} from '../../src/server/write/onboarding';

/** A bridge until redesign 3.7c Task 8 deletes this file: the old flow sends the fresh draft without `path`. */
export async function finishOnboardingAction(draft: unknown): Promise<FirstRunResult> {
  const user = await requireWebUser();
  const parsed = firstRunInputSchema.safeParse(
    typeof draft === 'object' && draft !== null ? { ...draft, path: 'fresh' } : draft,
  );
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const locale = webLocale('system', (await headers()).get('accept-language'));
  return finishWebOnboarding(getDb(), user.id, parsed.data, {
    locale,
    now: new Date(),
    defaultTimeZone: env().defaultTimeZone,
  });
}
