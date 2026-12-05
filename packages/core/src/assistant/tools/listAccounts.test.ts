import { describe, expect, it } from 'vitest';
import { accountBalances } from '../../accounts';
import { CONTEXT, fixtureData } from '../__fixtures__/userData';
import { listAccountsTool } from './listAccounts';

describe('list_accounts', () => {
  it('counts the archived account in netWorth, and not in spendable (redesign 3.4)', () => {
    const data = fixtureData();
    const withArchived = listAccountsTool.run(data, CONTEXT, { includeArchived: false });
    const liveOnly = listAccountsTool.run(
      { ...data, accounts: data.accounts.filter((account) => account.id !== 'a-old') },
      CONTEXT,
      { includeArchived: false },
    );
    const archived = accountBalances(data.accounts, data.transactions, CONTEXT.today).get('a-old');
    expect(withArchived.netWorth.minor - liveOnly.netWorth.minor).toBe(archived);
    expect(withArchived.spendable.minor).toBe(liveOnly.spendable.minor);
  });
});
