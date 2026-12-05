'use server';

import { requireWebUser } from '../../../src/server/auth/currentUser';
import { getDb } from '../../../src/server/db/client';
import { refreshAfterWrite } from '../../../src/server/page/refreshAfterWrite';
import {
  type AccountResult,
  restoreAccount as restoreFor,
} from '../../../src/server/write/accounts';
import { restoreGoal as restoreGoalFor } from '../../../src/server/write/goals';

export async function restoreAccountAction(id: string): Promise<AccountResult> {
  const user = await requireWebUser();
  return refreshAfterWrite(await restoreFor(getDb(), user.id, String(id), new Date()));
}
export async function restoreGoalAction(id: string): Promise<AccountResult> {
  const user = await requireWebUser();
  return refreshAfterWrite(await restoreGoalFor(getDb(), user.id, String(id), new Date()));
}
