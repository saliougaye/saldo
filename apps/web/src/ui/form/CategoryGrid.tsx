// apps/web/src/ui/form/CategoryGrid.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './form.module.css';

export interface CategoryOption {
  id: string;
  name: string;
  icon: IconName;
  colour: string;
  /** «disabled when it has a budget» (docs/redesign.md 3.5): shown, not offered. */
  disabled?: boolean;
  /** Why it is disabled («Ha già un budget»): read after the name; the cell has no room to show it. */
  note?: string;
}

/** Categories in four columns, three on the phone (mockup `.cats`). One is chosen. */
export function CategoryGrid({
  label,
  categories,
  selected,
  onSelect,
  columns = 4,
}: {
  label: string;
  categories: readonly CategoryOption[];
  selected: string | null;
  onSelect: (id: string) => void;
  /** Columns above the phone width: a popover is narrower than a form. */
  columns?: 3 | 4;
}) {
  return (
    <div
      className={styles.categories}
      style={{ '--grid-columns': columns } as CSSProperties}
      role="radiogroup"
      aria-label={label}
    >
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
          {category.note === undefined ? null : (
            <VisuallyHidden>{`, ${category.note}`}</VisuallyHidden>
          )}
        </button>
      ))}
    </div>
  );
}
