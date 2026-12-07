// apps/web/src/ui/form/ChoiceTiles.tsx
import type { IconName } from '@saldo/ui';
import type { CSSProperties } from 'react';
import { Icon } from '../Icon';
import styles from './form.module.css';

export interface ChoiceTile<V extends string> {
  value: V;
  title: string;
  /** The line under the title. The first-run account tiles have none (redesign 3.7c, C19). */
  note?: string;
  /** With an icon (the account types), the tile shows it instead of the radio dot. */
  icon?: IconName;
  colour?: string;
}

/**
 * Tiles that pick one value (mockup `.kind` and `.ptile`): the period kind in Preferenze and in the first run, the
 * account type of «Nuovo conto» and of the first run. `columns` is 2, 3 or 4 on the desktop; the phone uses at
 * most 2. `inline` puts the icon beside the title, one row high (mockup `.xtype`: the first-run account step).
 */
export function ChoiceTiles<V extends string>({
  label,
  tiles,
  selected,
  onSelect,
  columns = 3,
  inline = false,
}: {
  label: string;
  tiles: readonly ChoiceTile<V>[];
  selected: V | null;
  onSelect: (value: V) => void;
  columns?: 2 | 3 | 4;
  inline?: boolean;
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
          className={inline ? `${styles.tile} ${styles.tileInline}` : styles.tile}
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
          {tile.note === undefined ? null : <span className={styles.tileNote}>{tile.note}</span>}
        </button>
      ))}
    </div>
  );
}
