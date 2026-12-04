import type { GoalProgress } from './goals';

/** A goal as the target card sees it (§5.13). */
export interface GoalTargetInput {
  id: string;
  progress: GoalProgress;
}

export interface GoalCardStatus {
  expired: number;
  behind: number;
  reached: number;
}

export function goalCardStatus(items: readonly GoalTargetInput[]): GoalCardStatus {
  const count = (state: GoalProgress['state']) =>
    items.filter((item) => item.progress.state === state).length;
  return { expired: count('expired'), behind: count('behind'), reached: count('reached') };
}

export type GoalAdvice =
  | { kind: 'perPeriod'; perPeriod: number; gap: number; behind: boolean }
  | { kind: 'lastPeriod'; missing: number; days: number }
  | { kind: 'noDeadline'; missing: number }
  | { kind: 'expired'; missing: number }
  | { kind: 'reached'; target: number };

/** What the goal's sentence says (§5.14). */
export function goalAdvice(progress: GoalProgress): GoalAdvice {
  switch (progress.state) {
    case 'reached':
      return { kind: 'reached', target: progress.target };
    case 'expired':
      return { kind: 'expired', missing: progress.missing };
    case 'open':
      return { kind: 'noDeadline', missing: progress.missing };
    default:
      if (progress.periodsLeft === null || progress.periodsLeft <= 1) {
        return { kind: 'lastPeriod', missing: progress.missing, days: progress.daysLeft ?? 0 };
      }
      return {
        kind: 'perPeriod',
        perPeriod: progress.perPeriod ?? progress.missing,
        gap: Math.abs(progress.gap ?? 0),
        behind: progress.state === 'behind',
      };
  }
}

/**
 * How a goal's ring and bar are painted (§5.13): `attention` while behind or expired, `done` once
 * reached — the one green the palette allows itself — and `plain` otherwise.
 */
export type GoalTone = 'attention' | 'done' | 'plain';

export function goalTone(progress: Pick<GoalProgress, 'state'>): GoalTone {
  if (progress.state === 'reached') return 'done';
  return progress.state === 'expired' || progress.state === 'behind' ? 'attention' : 'plain';
}

/** The pace tick, «oggi» included; none once the goal is reached or expired (§5.13). */
export function goalPace(progress: Pick<GoalProgress, 'state' | 'pace'>): number | null {
  return progress.state === 'reached' || progress.state === 'expired' ? null : progress.pace;
}
