// apps/web/src/ui/composer/RecentChips.tsx
import type { PayeeSuggestion } from '@saldo/core';
import { Icon } from '../Icon';
import styles from './composer.module.css';
import type { ComposerCategory } from './types';

/**
 * The recent payees of a closed bar (mockup `.rc`): the category icon, then the name. They sit in one line,
 * and a chip without room drops to a hidden second line, so the bar never shows half a chip.
 */
export function RecentChips({
  recent,
  categories,
}: {
  recent: readonly PayeeSuggestion[];
  categories: readonly ComposerCategory[];
}) {
  return (
    <span className={styles.recent}>
      {recent.map((payee) => {
        const category = categories.find((item) => item.id === payee.categoryId);
        return (
          <span key={payee.description} className={styles.recentChip}>
            {category === undefined ? null : <Icon name={category.icon} size={12} />}
            <span className={styles.recentName}>{payee.description}</span>
          </span>
        );
      })}
    </span>
  );
}
