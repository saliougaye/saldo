'use client';

import { splitShares } from '@saldo/ui';
import type { DetailSection } from '../../../src/features/accounts/accountsSections';
import { paletteIndex } from '../../../src/ui/IconBox';
import styles from './accounts.module.css';
import { useAccounts } from './accountsContext';

/**
 * The bar under the balance of an account that holds goals (mockup `.dsplit`, §5.14): one segment for each goal in
 * its colour and a track segment for the free part; «{n} obiettivi {x}» and «Liberi {x}» under it.
 */
export function GoalsSplit({ goals, free }: { goals: DetailSection['goals']; free: number }) {
  const { plural, t, money } = useAccounts();
  const inGoals = goals.reduce((sum, goal) => sum + goal.saved, 0);
  const shares = splitShares([
    ...goals.map((goal) => ({
      key: goal.id,
      colorIndex: goal.colorIndex,
      amount: Math.max(0, goal.saved),
    })),
    { key: 'free', colorIndex: null, amount: Math.max(0, free) },
  ]);
  return (
    <div className={styles.split}>
      <div className={styles.splitBar} aria-hidden="true">
        {(shares ?? []).map(({ segment, share }) =>
          share <= 0 ? null : (
            <i
              key={segment.key}
              style={{
                flexGrow: share,
                background:
                  segment.colorIndex === null
                    ? 'var(--color-track)'
                    : `var(--category-${paletteIndex(segment.colorIndex)})`,
              }}
            />
          ),
        )}
      </div>
      <div className={styles.splitLegend}>
        <span>{plural('accounts.inGoals', goals.length, { amount: money(inGoals) })}</span>
        <span>{t('accounts.freeAmount', { amount: money(free) })}</span>
      </div>
    </div>
  );
}
