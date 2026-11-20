import { describe, expect, it } from 'vitest';
import { foldOthers } from './fold';

const item = (key: string, value: number) => ({ key, value });

describe('foldOthers', () => {
  it('keeps the six largest and folds the rest into one «other» entry', () => {
    const items = [9, 8, 7, 6, 5, 4, 3, 2].map((value, index) => item(`c${index}`, value));
    const folded = foldOthers(items, 6);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4', 'c5']);
    expect(folded.other).toEqual({ value: 5, count: 2, keys: ['c6', 'c7'] });
  });

  it('folds nothing when there are six or fewer', () => {
    const folded = foldOthers([item('a', 2), item('b', 1)], 6);
    expect(folded.kept).toHaveLength(2);
    expect(folded.other).toBeNull();
  });

  it('drops zero and negative values before ranking', () => {
    const folded = foldOthers([item('a', 0), item('b', -3), item('c', 4)], 6);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['c']);
    expect(folded.other).toBeNull();
  });

  it('keeps the input order for equal values, so a category does not jump between renders', () => {
    const folded = foldOthers([item('a', 5), item('b', 5), item('c', 5)], 2);
    expect(folded.kept.map((entry) => entry.key)).toEqual(['a', 'b']);
    expect(folded.other?.keys).toEqual(['c']);
  });
});
