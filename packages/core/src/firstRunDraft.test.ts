import { describe, expect, it } from 'vitest';
import type { AccountType } from './entities';
import { accountNameForType, firstRunAccountName } from './firstRunDraft';

/** `accounts.namePlaceholder.<type>` of `it.ts` (A3). */
const NAMES: Record<AccountType, string> = {
  checking: 'Conto principale',
  debit_card: 'Bancomat',
  credit_card: 'Carta di credito',
  cash: 'Contanti',
  savings: 'Conto deposito',
  investment: 'Fondo pensione',
  pocket: 'Obiettivo',
};
const defaultName = (type: AccountType): string => NAMES[type];

describe('accountNameForType', () => {
  it('follows the type while the name is the default of the old type', () => {
    expect(
      accountNameForType({ name: 'Conto principale', from: 'checking', to: 'cash', defaultName }),
    ).toBe('Contanti');
    expect(
      accountNameForType({ name: 'Contanti', from: 'cash', to: 'debit_card', defaultName }),
    ).toBe('Bancomat');
  });

  it('follows the type when the field is empty or holds only spaces', () => {
    expect(accountNameForType({ name: '', from: 'checking', to: 'savings', defaultName })).toBe(
      'Conto deposito',
    );
    expect(accountNameForType({ name: '   ', from: 'cash', to: 'checking', defaultName })).toBe(
      'Conto principale',
    );
  });

  it('follows the type when the name is the old default with spaces at the ends', () => {
    expect(
      accountNameForType({ name: ' Conto principale ', from: 'checking', to: 'cash', defaultName }),
    ).toBe('Contanti');
  });

  it('keeps a name that the user typed, exactly as typed', () => {
    expect(accountNameForType({ name: 'Fineco ', from: 'checking', to: 'cash', defaultName })).toBe(
      'Fineco ',
    );
  });
});

describe('firstRunAccountName', () => {
  it('trims the typed name', () => {
    expect(firstRunAccountName('  Fineco ', 'checking', defaultName)).toBe('Fineco');
  });

  it('gives the default of the type to an empty name', () => {
    expect(firstRunAccountName(' ', 'debit_card', defaultName)).toBe('Bancomat');
  });
});
