// apps/web/src/ui/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface CategoryOption {
  id: string;
  name: string;
  icon: IconName;
  colour: string;
  /** «disabled when it has a budget» (docs/redesign.md 3.5): shown, not offered. */
  disabled?: boolean;
}

/** Categories in four columns, three on the phone (mockup `.cats`). One is chosen. */
export function CategoryGrid({
  label,
  categories,
  selected,
  onSelect,
}: {
  label: string;
  categories: readonly CategoryOption[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={styles.categories} role="radiogroup" aria-label={label}>
      {categories.map((category) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
        <button
          key={category.id}
          type="button"
          role="radio"
          aria-checked={category.id === selected}
          disabled={category.disabled === true}
          className={styles.category}
          style={{ '--chip-colour': category.colour } as CSSProperties}
          onClick={() => onSelect(category.id)}
        >
          <span className={`${styles.tint} ${styles.categoryIcon}`} aria-hidden="true">
            <Icon name={category.icon} size={14} />
          </span>
          <span className={styles.categoryName}>{category.name}</span>
        </button>
      ))}
    </div>
  );
}
