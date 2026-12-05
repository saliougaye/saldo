import { describe, expect, it } from 'vitest';
import { queryOf, stateOf } from './accountsUrlState';

const state = (query: string) => stateOf(new URLSearchParams(query)).selection;

describe('the URL of Conti (redesign 3.5)', () => {
  it('reads each form', () => {
    expect(state('new')).toEqual({ kind: 'new', type: null });
    expect(state('new&type=cash')).toEqual({ kind: 'new', type: 'cash' });
    expect(state('a=x&edit')).toEqual({ kind: 'account', id: 'x', view: 'edit' });
    expect(state('a=x&tx')).toEqual({ kind: 'account', id: 'x', view: 'tx' });
    expect(state('newGoal&preset=trip')).toEqual({ kind: 'newGoal', preset: 'trip' });
    expect(state('g=y&edit')).toEqual({ kind: 'goal', id: 'y', view: 'edit' });
    expect(state('g=y&spend')).toEqual({ kind: 'goal', id: 'y', view: 'spend' });
  });

  it('ignores a bad value instead of failing', () => {
    expect(state('new&type=boat')).toEqual({ kind: 'new', type: null });
    expect(state('newGoal&preset=boat')).toEqual({ kind: 'newGoal', preset: null });
    expect(state(`a=${'x'.repeat(300)}`)).toBeNull();
    expect(state('a=')).toBeNull();
  });

  it('writes back what it reads', () => {
    for (const query of [
      'new&type=cash',
      'a=x&tx',
      'g=y&spend',
      'newGoal&preset=trip',
      'a=x&archive',
    ]) {
      const read = stateOf(new URLSearchParams(query));
      expect(queryOf(read, new URLSearchParams())).toBe(query);
    }
  });
});
