import { EMPTY_FILTERS } from '@saldo/core';
import { describe, expect, it } from 'vitest';
import { filtersFromSearch, searchFromFilters } from './listParams';

describe('filtersFromSearch', () => {
  it('reads several tags from one repeated parameter', () => {
    expect(filtersFromSearch({ tag: 'g1,g2' }).tagIds).toEqual(['g1', 'g2']);
  });

  it('ignores a direction it does not know', () => {
    expect(filtersFromSearch({ direction: 'sideways' }).direction).toBe('all');
  });

  it('reads an empty category as no filter, as it reads an empty account', () => {
    expect(filtersFromSearch({ category: '' }).categoryId).toBeNull();
    expect(filtersFromSearch({ account: '' }).accountId).toBeNull();
    expect(filtersFromSearch({ category: 'c1' }).categoryId).toBe('c1');
  });
});

describe('searchFromFilters', () => {
  it('writes nothing for the empty set, so the plain URL is the unfiltered list', () => {
    expect(searchFromFilters(EMPTY_FILTERS)).toEqual({});
  });

  it('writes only what is set', () => {
    expect(
      searchFromFilters({ ...EMPTY_FILTERS, query: 'bar', direction: 'income', tagIds: ['g1'] }),
    ).toEqual({ q: 'bar', direction: 'income', tag: 'g1' });
  });
});
