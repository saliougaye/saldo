import { describe, expect, it } from 'vitest';
import { heatLevels, periodWeeks } from './heatGrid';

describe('periodWeeks', () => {
  it('lays a period out in weeks, Monday first, starting on its first day', () => {
    // 27 ott 2026 is a Tuesday; the period ends on Thursday 26 nov.
    const weeks = periodWeeks('2026-10-27', '2026-11-26', 'monday');
    expect(weeks[0]?.[0]).toBeNull();
    expect(weeks[0]?.[1]).toBe('2026-10-27');
    expect(weeks.at(-1)?.[3]).toBe('2026-11-26');
    expect(weeks.at(-1)?.[4]).toBeNull();
    expect(weeks.flat().filter((date) => date !== null)).toHaveLength(31);
  });
});

describe('heatLevels', () => {
  it('gives 0 to a day without expenses and 1 to 4 to the rest by rank', () => {
    expect(heatLevels([0, 10, 20, 30, 40])).toEqual([0, 1, 2, 3, 4]);
  });

  it('gives equal values the same level', () => {
    expect(heatLevels([5, 5, 5, 0])).toEqual([4, 4, 4, 0]);
  });

  it('is all zero for an empty period', () => {
    expect(heatLevels([0, 0])).toEqual([0, 0]);
  });
});
