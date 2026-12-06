import { describe, expect, it } from 'vitest';
import { normalizeText } from '../filters';
import { storedFingerprints, transactionFingerprint } from './fingerprint';

describe('normalizeText', () => {
  it('lowercases, strips accents and collapses whitespace', () => {
    expect(normalizeText('  Caffè   Corretto ')).toBe('caffe corretto');
    expect(normalizeText('PERÒ\tcosì\nfan tutte')).toBe('pero cosi fan tutte');
  });
});

describe('transactionFingerprint', () => {
  const base: Parameters<typeof transactionFingerprint>[0] = {
    date: '2026-08-12',
    amount: 500,
    kind: 'expense',
    description: 'Aperitivo',
    accountName: 'Banca',
  };

  it('ignores casing and spacing in the text it joins', () => {
    expect(transactionFingerprint(base)).toBe(
      transactionFingerprint({ ...base, description: '  aperitivo ', accountName: 'BANCA' }),
    );
  });

  it('separates rows that differ in date, amount, kind or account', () => {
    const of = (patch: Partial<typeof base>) => transactionFingerprint({ ...base, ...patch });
    const all = new Set([
      of({}),
      of({ date: '2026-08-13' }),
      of({ amount: 501 }),
      of({ kind: 'income' }),
      of({ accountName: 'Contanti' }),
      of({ description: 'Altro' }),
    ]);
    expect(all.size).toBe(6);
  });
});

describe('storedFingerprints', () => {
  const accounts = [
    { id: 'a1', name: 'Banca' },
    { id: 'a2', name: 'Contanti' },
  ];
  const tx = (
    patch: Partial<Parameters<typeof storedFingerprints>[1][number]>,
  ): Parameters<typeof storedFingerprints>[1][number] => ({
    kind: 'expense',
    date: '2026-08-12',
    amount: 500,
    description: 'Aperitivo',
    accountId: 'a1',
    ...patch,
  });

  it('fingerprints each expense and income by the name of its account', () => {
    expect(storedFingerprints(accounts, [tx({}), tx({ kind: 'income', accountId: 'a2' })])).toEqual(
      new Set([
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'expense',
          description: 'Aperitivo',
          accountName: 'Banca',
        }),
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'income',
          description: 'Aperitivo',
          accountName: 'Contanti',
        }),
      ]),
    );
  });

  it('leaves out transfers: the importer never makes one', () => {
    expect(storedFingerprints(accounts, [tx({ kind: 'transfer' })]).size).toBe(0);
  });

  it('uses an empty name for an account it does not know', () => {
    expect(storedFingerprints([], [tx({})])).toEqual(
      new Set([
        transactionFingerprint({
          date: '2026-08-12',
          amount: 500,
          kind: 'expense',
          description: 'Aperitivo',
          accountName: '',
        }),
      ]),
    );
  });
});
