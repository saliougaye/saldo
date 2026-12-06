import { describe, expect, it } from 'vitest';
import { CONTEXT, fixtureData } from '../__fixtures__/userData';
import { listAccountsTool } from './listAccounts';

describe('list_accounts', () => {
  it('leaves the archived account out of netWorth and of spendable (3.6i, U1)', () => {
    const data = fixtureData();
    const withArchived = listAccountsTool.run(data, CONTEXT, { includeArchived: false });
    const liveOnly = listAccountsTool.run(
      { ...data, accounts: data.accounts.filter((account) => account.id !== 'a-old') },
      CONTEXT,
      { includeArchived: false },
    );
    expect(withArchived.netWorth.minor).toBe(liveOnly.netWorth.minor);
    expect(withArchived.spendable.minor).toBe(liveOnly.spendable.minor);
  });
});
