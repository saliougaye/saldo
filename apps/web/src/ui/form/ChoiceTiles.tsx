// apps/web/src/ui/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  note: string;
  /** With an icon (the account types), the tile shows it instead of the radio dot. */
  icon?: IconName;
  colour?: string;
}

/**
 * Tiles that pick one value (mockup `.kind` and `.ptile`): the period kind in Preferenze, the account type
 * as the first step of «Nuovo conto». `columns` is 3 or 4 on the desktop; the phone uses at most 2.
 */
export function ChoiceTiles<V extends string>({
  label,
  tiles,
  selected,
  onSelect,
  columns = 3,
}: {
  label: string;
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
  columns?: 3 | 4;
}) {
  return (
    <div
      className={styles.tiles}
      role="radiogroup"
      aria-label={label}
      style={{ '--tile-columns': columns } as CSSProperties}
    >
      {tiles.map((tile) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled button in a radiogroup, not a native radio input.
        <button
          key={tile.value}
          type="button"
          role="radio"
          aria-checked={tile.value === selected}
          className={styles.tile}
          onClick={() => onSelect(tile.value)}
        >
          {tile.icon === undefined ? (
            <span className={styles.tileDot} aria-hidden="true" />
          ) : (
            <span
              className={`${styles.tint} ${styles.tileIcon}`}
              style={{ '--chip-colour': tile.colour ?? 'var(--color-text)' } as CSSProperties}
              aria-hidden="true"
            >
              <Icon name={tile.icon} size={14} />
            </span>
          )}
          <span className={styles.tileTitle}>{tile.title}</span>
          <span className={styles.tileNote}>{tile.note}</span>
        </button>
      ))}
    </div>
  );
}
