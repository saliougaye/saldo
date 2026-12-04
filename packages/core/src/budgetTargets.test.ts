import { describe, expect, it } from 'vitest';
import { type BudgetTargetInput, rankBudget } from './budgetTargets';

function budget(id: string, spent: number, limit: number, pace = 0.8): BudgetTargetInput {
  const ratio = spent / limit;
  return {
    id,
    pace,
    progress: { spent, limit, ratio, overPace: ratio > pace, overLimit: ratio > 1 },
  };
}

describe('rankBudget', () => {
  it('puts a budget over its limit in the top tier, scored by the overrun in money', () => {
    expect(rankBudget(budget('spesa', 43080, 42000))).toEqual({
      id: 'spesa',
      tier: 2,
      score: 1080,
    });
  });

  it('puts a budget over pace in the middle tier, scored by how far past the pace', () => {
    const ranked = rankBudget(budget('shopping', 8900, 10000));
    expect(ranked.tier).toBe(1);
    expect(ranked.score).toBeCloseTo(0.09, 10);
  });

  it('ranks the rest by how close they are to the pace', () => {
    const ranked = rankBudget(budget('trasporti', 11780, 25000));
    expect(ranked.tier).toBe(0);
    expect(ranked.score).toBeCloseTo(0.4712 / 0.8, 10);
  });

  it('scores the rest by ratio alone on the first day, when the pace is 0', () => {
    expect(rankBudget(budget('svago', 0, 12000, 0)).score).toBe(0);
  });
});
