import type { BudgetProgress } from './budgets';

/** A budget as the target card sees it (§5.13). */
export interface BudgetTargetInput {
  id: string;
  progress: Pick<BudgetProgress, 'spent' | 'limit' | 'ratio' | 'overPace' | 'overLimit'>;
  /** elapsed / length of the budget's own range. */
  pace: number;
}

export interface RankedBudget {
  id: string;
  /** Higher tiers win outright, whatever the score. */
  tier: number;
  /** Ranks budgets inside a tier, higher first. */
  score: number;
}

/** Over limit (money) → over pace (points past the pace) → the rest (closest to pace first). */
export function rankBudget({ id, progress, pace }: BudgetTargetInput): RankedBudget {
  if (progress.overLimit) return { id, tier: 2, score: progress.spent - progress.limit };
  if (progress.overPace) return { id, tier: 1, score: progress.ratio - pace };
  return { id, tier: 0, score: pace > 0 ? progress.ratio / pace : progress.ratio };
}
