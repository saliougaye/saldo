'use server';

import { requireWebUser } from '../../../../src/server/auth/currentUser';
import { getDb } from '../../../../src/server/db/client';
import { refreshAfterWrite } from '../../../../src/server/page/refreshAfterWrite';
import type { AccountResult } from '../../../../src/server/write/accounts';
import { restoreGoal } from '../../../../src/server/write/goals';

/** «Ripristina» of a closed goal in Profilo → Obiettivi: the page renders again with it open. */
export async function restoreGoalAction(id: string): Promise<AccountResult> {
  const user = await requireWebUser();
  return refreshAfterWrite(await restoreGoal(getDb(), user.id, String(id), new Date()));
}
